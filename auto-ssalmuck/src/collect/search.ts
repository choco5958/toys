import { reportProblem, type Context } from '../context.ts';
import type { SearchChannel } from '../db/learning.ts';
import { parseDeadline } from '../shared/time.ts';
import { formKey } from '../shared/url.ts';
import { UNKNOWN, type Candidate } from '../types.ts';
import { youtubeResting } from '../shared/youtube.ts';
import { attribute, isFormUrl, readableUrl, textOf } from '../verify/page.ts';
import { guessDeadline, isNoise, resolve, worthChecking } from './entries.ts';
import { intake } from './intake.ts';
import { scannedHosts } from './research.ts';

const READERS = 4;
const REWARD_WORDS = /이벤트|경품|추첨|증정|나눔|기프티콘|상품권|쿠폰|설문|퀴즈|응모|체험단|만족도|giveaway/i;
const VIDEO_WORDS = /이벤트|추첨|증정|나눔|giveaway/i;
const OVER_WORDS = /당첨자\s*(?:발표|명단|공지)|\(마감\)|\[마감\]|마감되었|종료되었|이벤트\s*(?:종료|완료)/;
const PERSONAL_HOSTS = /(^|\.)(naver\.com|pstatic\.net|tistory\.com|youtube\.com|youtu\.be|daum\.net|google\.com|goo\.gl|linktr\.ee|litt\.ly|inpock\.co\.kr)$/i;

const SEARCH_URL: Record<SearchChannel, (query: string) => string> = {
  naver_blog: (query) => `https://search.naver.com/search.naver?ssc=tab.blog.all&query=${encodeURIComponent(query)}&nso=${encodeURIComponent('so:dd,p:1d')}`,
  youtube: (query) => `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=EgQIAxAB`,
};

const unique = (items: string[]): string[] => [...new Set(items)];
const blogPosts = (html: string): string[] => unique([...html.matchAll(/https:\/\/blog\.naver\.com\/[\w-]+\/\d+/g)].map((m) => m[0]));

function candidateOf(url: string, title: string, context: string, sourceUrl: string, now: Date): Candidate | null {
  const deadline = guessDeadline(context, now);
  const closing = parseDeadline(deadline);
  if ((closing && closing <= now) || !worthChecking(context) || OVER_WORDS.test(title)) return null;
  return {
    title: title.slice(0, 150), organizer: UNKNOWN, officialUrl: url, sourceUrl, prize: UNKNOWN, winnerCount: null, deadline,
    requiredInfo: [], loginProvider: null, purchaseRequired: null, evidence: context.slice(0, 400),
  };
}

function linkedText(html: string): string {
  const start = html.indexOf('se-main-container');
  const body = (start === -1 ? html : html.slice(start)).replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ');
  return textOf(body.replace(/<a\b[^>]*>([\s\S]*?)<\/a>/gi, (whole, inner: string) => {
    const href = attribute(whole.slice(0, whole.indexOf('>') + 1), 'href');
    return ` ${inner} ${/^https:/i.test(href) ? href.replace(/&/g, '&amp;') : ''} `;
  }));
}

function outboundLinks(text: string, pageTitle: string, sourceUrl: string, now: Date, skipHosts: ReadonlySet<string>): Candidate[] {
  const found = new Map<string, { url: string; context: string }>();
  let from = 0;
  for (const match of text.matchAll(/https:\/\/[^\s<>"')\]|]+/g)) {
    const url = resolve(match[0], sourceUrl);
    const context = text.slice(Math.max(from, match.index - 220), match.index).trim();
    from = match.index + match[0].length;
    if (!url || isNoise(url)) continue;
    const form = isFormUrl(url);
    const homepage = url.pathname === '/' && !url.search;
    if (!form && (homepage || skipHosts.has(url.hostname) || PERSONAL_HOSTS.test(url.hostname) || !REWARD_WORDS.test(context))) continue;
    const key = formKey(url.href) ?? url.href;
    if (!found.has(key)) found.set(key, { url: url.href, context });
  }
  const single = found.size === 1;
  return [...found.values()].flatMap(({ url, context }) => {
    const title = single || context.length < 8 ? pageTitle : context.slice(-90);
    if (!REWARD_WORDS.test(`${title} ${context} ${pageTitle}`)) return [];
    const candidate = candidateOf(url, title, `${context} ${single ? pageTitle : ''}`.trim(), sourceUrl, now);
    return candidate ? [candidate] : [];
  });
}

export function blogCandidates(html: string, url: string, now: Date, skipHosts: ReadonlySet<string> = new Set()): Candidate[] {
  const heading = /<meta\b[^>]*property=["']og:title["'][^>]*>/i.exec(html)?.[0];
  return outboundLinks(linkedText(html), heading ? attribute(heading, 'content') : '', url, now, skipHosts);
}

const runsText = (json: string): string =>
  [...json.matchAll(/"text":("(?:[^"\\]|\\.)*")/g)].map((m) => String(JSON.parse(m[1]!))).join('');

export function videoCandidates(html: string, sourceUrl: string, now: Date): Candidate[] {
  return html.split('"videoRenderer":{"videoId":"').slice(1).flatMap((block) => {
    const id = /^[\w-]{11}(?=")/.exec(block)?.[0];
    const title = runsText(/"title":\{"runs":\[((?:"(?:[^"\\]|\\.)*"|[^"\]])*)\]/.exec(block)?.[1] ?? '');
    const channel = runsText(/"ownerText":\{"runs":\[(\{"text":"(?:[^"\\]|\\.)*")/s.exec(block)?.[1] ?? '');
    const summary = runsText(/"snippetText":\{"runs":\[((?:"(?:[^"\\]|\\.)*"|[^"\]])*)\]/.exec(block)?.[1] ?? '');
    if (!id || !VIDEO_WORDS.test(`${title} ${summary}`)) return [];
    const candidate = candidateOf(`https://www.youtube.com/watch?v=${id}`, title, `${title} ${summary}`, sourceUrl, now);
    return candidate ? [{ ...candidate, organizer: channel || UNKNOWN }] : [];
  });
}

export function seedSearches(ctx: Context): void {
  for (const search of ctx.settings.searches) ctx.store.learning.addSearch(search.channel, search.query, 'seed');
}

async function resultsOf(ctx: Context, channel: SearchChannel): Promise<{ url: string; html: string }[]> {
  const results: { url: string; html: string }[] = [];
  for (const { query } of ctx.store.learning.nextSearches(channel, ctx.settings.searchesPerRun[channel])) {
    const url = SEARCH_URL[channel](query);
    const page = await ctx.readPage(url);
    if ('body' in page && page.body) {
      ctx.store.learning.markSearched(channel, query);
      results.push({ url, html: page.body });
    }
  }
  return results;
}

const nothingFound = (): Error => new Error('검색 결과가 하나도 없음. 접속 차단이나 화면 변경 확인 필요');

async function unwrapped(ctx: Context, candidate: Candidate): Promise<Candidate[]> {
  if (new URL(candidate.officialUrl).hostname !== 'naver.me') return [candidate];
  const target = await ctx.probe(candidate.officialUrl);
  if (!('finalUrl' in target)) return [];
  const url = new URL(target.finalUrl);
  return isFormUrl(url) || !PERSONAL_HOSTS.test(url.hostname) ? [{ ...candidate, officialUrl: url.href }] : [];
}

async function searchBlogs(ctx: Context): Promise<void> {
  if (ctx.settings.searchesPerRun.naver_blog === 0) return;
  const { learning } = ctx.store;
  const posts = unique((await resultsOf(ctx, 'naver_blog')).flatMap((result) => blogPosts(result.html)));
  if (posts.length === 0) throw nothingFound();
  const waiting = posts.filter((url) => !learning.isSeen(url)).slice(0, ctx.settings.searchPagesPerRun);
  const skipHosts = new Set(scannedHosts(ctx));
  const candidates: Candidate[] = [];
  const read: { url: string; outcome: string }[] = [];
  const reader = async (): Promise<void> => {
    for (let url = waiting.shift(); url; url = waiting.shift()) {
      const page = await ctx.readPage(readableUrl(url));
      if (!('body' in page) || !page.body) continue;
      const found = (await Promise.all(blogCandidates(page.body, url, ctx.now(), skipHosts).map((c) => unwrapped(ctx, c)))).flat();
      candidates.push(...found);
      read.push({ url, outcome: found.length > 0 ? 'candidate' : '블로그 글에 응모 링크 없음' });
    }
  };
  await Promise.all(Array.from({ length: READERS }, reader));
  await intake(ctx, 'search:naver_blog', candidates);
  for (const { url, outcome } of read) learning.markSeen(url, 'search:naver_blog', outcome);
}

async function searchVideos(ctx: Context): Promise<void> {
  if (ctx.settings.searchesPerRun.youtube === 0) return;
  if (youtubeResting(ctx.store, ctx.now())) {
    ctx.log('유튜브 검색은 쉬는 중');
    return;
  }
  const results = await resultsOf(ctx, 'youtube');
  if (youtubeResting(ctx.store, ctx.now())) return;
  if (results.every((result) => !result.html.includes('"videoRenderer"'))) throw nothingFound();
  const found = new Map(results.flatMap((result) => videoCandidates(result.html, result.url, ctx.now())).map((c) => [c.officialUrl, c]));
  const fresh = [...found.values()].filter((c) => !ctx.store.learning.isSeen(c.officialUrl));
  await intake(ctx, 'search:youtube', fresh);
  for (const { officialUrl } of fresh) ctx.store.learning.markSeen(officialUrl, 'search:youtube', 'candidate');
}

export async function search(ctx: Context): Promise<void> {
  seedSearches(ctx);
  for (const [label, run] of [['네이버 블로그 검색', searchBlogs], ['유튜브 검색', searchVideos]] as const) {
    try {
      await run(ctx);
    } catch (err) {
      reportProblem(ctx, `${label} 실패`, err);
    }
  }
}
