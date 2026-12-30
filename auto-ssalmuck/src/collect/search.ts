import { z } from 'zod';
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
import { CHANNEL_ID, channelVideos, rememberYoutubeChannel } from './youtube-channels.ts';

const READERS = 4;
const REWARD_WORDS = /이벤트|경품|추첨|증정|나눔|기프티콘|상품권|쿠폰|설문|퀴즈|응모|체험단|만족도|giveaway/i;
const VIDEO_WORDS = /이벤트|추첨|증정|나눔|경품|응모|give\s*away|(?:구독자|시청자)(?:분들?|님들?|들)?\s*(?:를?\s*위한|에게|께|대상)?\s*(?:(?:감사|깜짝|특별)\s*)?(?:선물|기프티콘|상품권)/i;
const VIDEO_PRIZE = /기프티(?:콘|쇼)|상품권|교환권|쿠폰|선물|커피|아메리카노|치킨|스타벅스|네이버\s*페이|포인트/;
const VIDEO_OFFER = /댓글|정답|퀴즈|설문|참여|선착순|\d+\s*(?:명|분)(?:께|에게)|드립니다|드려요|쏩니다|쏠게요|보내드/;
const VIDEO_RESULT = /당첨\s*(?:자|되신\s*분)?\s*(?:발표|명단|공개|공지|안내|확인|결과|후기|인증)|(?:추첨|이벤트|경품|응모)\s*결과|결과\s*발표|당첨을?\s*축하|(?:응모|참여|접수|이벤트)\s*마감(?!\s*(?:일|임박|예정|까지|전))|[[(【]\s*종료\s*[\])】]|종료된\s*이벤트|구독자\s*선물\s*(?:개봉|언박싱)/;
const VIDEO_CLOSED = /(?:이벤트|응모|참여|접수)(?:가|는|이|은)?\s*(?:이미\s*)?(?:종료|마감)\s*(?:되었|됐|했|하였)|당첨\s*자?\s*발표\s*(?:영상|완료|했습니다|입니다)|^당첨\s*자?\s*발표[.!]*$|당첨을?\s*축하(?:드|합)/;
const OVER_WORDS = /당첨자\s*(?:발표|명단|공지)|\(마감\)|\[마감\]|마감되었|종료되었|이벤트\s*(?:종료|완료)/;
const PERSONAL_HOSTS = /(^|\.)(naver\.com|pstatic\.net|tistory\.com|youtube\.com|youtu\.be|daum\.net|google\.com|goo\.gl|linktr\.ee|litt\.ly|inpock\.co\.kr)$/i;

const SEARCH_URL: Record<SearchChannel, (query: string) => string> = {
  naver_blog: (query) => `https://search.naver.com/search.naver?ssc=tab.blog.all&query=${encodeURIComponent(query)}&nso=${encodeURIComponent('so:dd,p:1d')}`,
  youtube: (query) => `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=EgQIAxAB`,
};

const BLOG_POST = /https:\/\/blog\.naver\.com\/[\w-]+\/\d+/g;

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

const endpoint = z.object({ browseEndpoint: z.object({ browseId: z.string().optional() }).optional() });
const videoText = z.object({
  runs: z.array(z.object({ text: z.string(), navigationEndpoint: endpoint.optional() })).optional(),
  simpleText: z.string().optional(),
});
const rendererSchema = z.object({
  videoId: z.string().regex(/^[\w-]{11}$/),
  title: videoText,
  ownerText: videoText.optional(),
  longBylineText: videoText.optional(),
  shortBylineText: videoText.optional(),
  channelThumbnailSupportedRenderers: z.object({
    channelThumbnailWithLinkRenderer: z.object({ navigationEndpoint: endpoint.optional() }).optional(),
  }).optional(),
  detailedMetadataSnippets: z.array(z.object({ snippetText: videoText.optional() })).optional(),
  descriptionSnippet: videoText.optional(),
});

function videoRenderer(block: string) {
  let depth = 0;
  for (const token of block.matchAll(/"(?:[^"\\]|\\.)*"|[{}]/g)) {
    if (token[0] === '{') depth++;
    if (token[0] !== '}' || --depth !== 0) continue;
    try {
      return rendererSchema.safeParse(JSON.parse(block.slice(0, token.index + 1))).data;
    } catch {
      return;
    }
  }
}

const runsText = (value?: z.infer<typeof videoText>): string =>
  value?.runs?.map((run) => run.text).join('') ?? value?.simpleText ?? '';

function videoCandidate(id: string, title: string, summary: string, channel: string, sourceUrl: string, now: Date): Candidate | null {
  const context = `${title} ${summary}`.trim();
  if (!title || VIDEO_RESULT.test(title) || VIDEO_CLOSED.test(summary)) return null;
  if (!VIDEO_WORDS.test(context) && !(VIDEO_PRIZE.test(context) && VIDEO_OFFER.test(context))) return null;
  const candidate = candidateOf(`https://www.youtube.com/watch?v=${id}`, title, context, sourceUrl, now);
  if (candidate) candidate.organizer = channel || UNKNOWN;
  return candidate;
}

type VideoCandidate = Candidate & { channelId?: string };

export function videoCandidates(html: string, sourceUrl: string, now: Date): VideoCandidate[] {
  return html.split(/"videoRenderer"\s*:\s*(?=\{)/).slice(1).flatMap((block) => {
    const renderer = videoRenderer(block);
    if (!renderer) return [];
    const owners = [renderer.ownerText, renderer.longBylineText, renderer.shortBylineText];
    const channel = runsText(renderer.ownerText) || runsText(renderer.longBylineText) || runsText(renderer.shortBylineText);
    const summary = renderer.detailedMetadataSnippets?.map((snippet) => runsText(snippet.snippetText)).join(' ') || runsText(renderer.descriptionSnippet);
    const candidate: VideoCandidate | null = videoCandidate(renderer.videoId, runsText(renderer.title), summary, channel, sourceUrl, now);
    if (!candidate) return [];
    const thumbnail = renderer.channelThumbnailSupportedRenderers?.channelThumbnailWithLinkRenderer;
    const endpoints = owners.map((owner) => owner?.runs?.[0]?.navigationEndpoint);
    endpoints.push(thumbnail?.navigationEndpoint);
    for (const item of endpoints) {
      const id = item?.browseEndpoint?.browseId;
      if (id && CHANNEL_ID.test(id)) {
        candidate.channelId = id;
        break;
      }
    }
    return [candidate];
  });
}

export function seedSearches(ctx: Context): void {
  for (const search of ctx.settings.searches) ctx.store.learning.addSearch(search.channel, search.query, 'seed');
}

async function* resultsOf(ctx: Context, channel: SearchChannel) {
  for (const { query } of ctx.store.learning.nextSearches(channel, ctx.settings.searchesPerRun[channel])) {
    if (channel === 'youtube' && youtubeResting(ctx.store, ctx.now())) break;
    const url = SEARCH_URL[channel](query);
    const page = await ctx.readPage(url);
    if ('body' in page && page.body) {
      ctx.store.learning.markSearched(channel, query);
      yield { url, html: page.body };
    }
  }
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
  const posts = new Set<string>();
  for await (const { html } of resultsOf(ctx, 'naver_blog')) {
    for (const [url] of html.matchAll(BLOG_POST)) posts.add(url);
  }
  if (posts.size === 0) throw nothingFound();
  const waiting = [...posts].filter((url) => !learning.isSeen(url)).slice(0, ctx.settings.searchPagesPerRun);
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

async function intakeVideos(ctx: Context, source: string, found: Map<string, Candidate>): Promise<void> {
  const fresh = [...found.values()].filter((c) => !ctx.store.learning.isSeen(c.officialUrl));
  if (!fresh.length) return;
  await intake(ctx, source, fresh);
  for (const { officialUrl } of fresh) ctx.store.learning.markSeen(officialUrl, source, 'candidate');
}

async function searchChannels(ctx: Context): Promise<void> {
  const found = new Map<string, Candidate>();
  for await (const { id, title, summary, channel, sourceUrl } of channelVideos(ctx)) {
    const candidate = videoCandidate(id, title, summary, channel, sourceUrl, ctx.now());
    if (candidate) found.set(candidate.officialUrl, candidate);
  }
  await intakeVideos(ctx, 'channel:youtube', found);
}

async function searchVideos(ctx: Context): Promise<void> {
  if (ctx.settings.searchesPerRun.youtube === 0) return;
  if (youtubeResting(ctx.store, ctx.now())) {
    ctx.log('유튜브 검색은 쉬는 중');
    return;
  }
  let hasVideos = false;
  const found = new Map<string, VideoCandidate>();
  for await (const { html, url } of resultsOf(ctx, 'youtube')) {
    if (!html.includes('"videoRenderer"')) continue;
    hasVideos = true;
    for (const candidate of videoCandidates(html, url, ctx.now())) {
      if (!found.get(candidate.officialUrl)?.channelId) found.set(candidate.officialUrl, candidate);
    }
  }
  if (!hasVideos && !youtubeResting(ctx.store, ctx.now())) throw nothingFound();
  for (const candidate of found.values()) {
    if (candidate.channelId) rememberYoutubeChannel(ctx, candidate.officialUrl, candidate.channelId, candidate.organizer);
  }
  await intakeVideos(ctx, 'search:youtube', found);
}

export async function search(ctx: Context): Promise<void> {
  seedSearches(ctx);
  for (const [label, run] of [['네이버 블로그 검색', searchBlogs], ['유튜브 검색', searchVideos], ['유튜브 채널', searchChannels]] as const) {
    try {
      await run(ctx);
    } catch (err) {
      reportProblem(ctx, `${label} 실패`, err);
    }
  }
}
