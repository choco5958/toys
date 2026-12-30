import { reportProblem, type Context } from '../context.ts';
import type { Feed } from '../db/learning.ts';
import { kstDateTime, parseDeadline } from '../shared/time.ts';
import { UNKNOWN, type Candidate } from '../types.ts';
import { textOf } from '../verify/page.ts';
import { anchors, entriesOf, guessDeadline, worthChecking, type Entry } from './entries.ts';
import { isEventhouseList } from './eventhouse.ts';
import { intake } from './intake.ts';
import { originalLink, titleOf } from './relay.ts';

const REDIRECT_PATH = /^\/(go|out|link|redirect)\//i;
const MAX_EMPTY_SCANS = 6;
const UNREADABLE_RUNS_TO_REPORT = 3;
const NO_BODY = '본문을 읽지 못함';

type Dropped = '제외 단어' | '마감 지남' | '열리지 않음' | '외부 링크 없음';

export function seedFeeds(ctx: Context): void {
  for (const feed of ctx.settings.feeds) ctx.store.learning.addFeed({ ...feed, origin: 'seed', status: 'active' });
}

function cleanTitle(title: string): string {
  const base = title
    .replace(/^\d+(?:위|\.)\s+/, '')
    .replace(/^\[[^\]]*마감\]\s*/, '')
    .replace(/\s*\|\s*경품:.*$/, '');
  const short = base.replace(/\s+D-\d+.*$/, '');
  return short.length >= 6 ? short : base;
}

function candidateFrom(entry: Entry, feed: Feed, officialUrl: string, title: string, deadline: string | null): Candidate {
  return {
    title: cleanTitle(title).slice(0, 150), officialUrl, sourceUrl: entry.direct ? feed.url : entry.url, deadline,
    organizer: entry.eventhouse?.organizer ?? UNKNOWN, prize: entry.eventhouse?.prize ?? UNKNOWN, winnerCount: entry.eventhouse?.winnerCount ?? null,
    requiredInfo: [], loginProvider: null, purchaseRequired: null, evidence: entry.text,
  };
}

async function toCandidate(ctx: Context, feed: Feed, entry: Entry): Promise<Candidate | Dropped> {
  const listed = guessDeadline(entry.eventhouse?.closing ?? entry.text, ctx.now());
  const listedDate = parseDeadline(listed);
  if (!worthChecking(entry.text)) return '제외 단어';
  if (listedDate && listedDate <= ctx.now()) return '마감 지남';
  if (entry.eventhouse) return candidateFrom(entry, feed, entry.eventhouse.videoUrl ?? entry.url, entry.eventhouse.title, listed);
  if (entry.direct) return candidateFrom(entry, feed, entry.url, entry.text, listed);
  const page = await ctx.readPage(entry.url);
  if ('reason' in page) return '열리지 않음';
  if (!page.body) throw new Error(page.trouble ?? NO_BODY);
  const title = titleOf(page.body, entry.text);
  if (!worthChecking(title)) return '제외 단어';
  const deadline = listed ?? guessDeadline(textOf(page.body), ctx.now());
  const closing = parseDeadline(deadline);
  if (closing && closing <= ctx.now()) return '마감 지남';
  if (feed.kind === 'official') return candidateFrom(entry, feed, entry.url, entry.text, deadline);
  const target = originalLink(page.body, entry.url);
  const redirect = target ? null : anchors(page.body, entry.url).find((a) => REDIRECT_PATH.test(a.url.pathname));
  if (redirect) return candidateFrom(entry, feed, redirect.url.href, title, deadline);
  return target ? candidateFrom(entry, feed, target, title, deadline) : '외부 링크 없음';
}

export async function readEntries(ctx: Context, feed: Pick<Feed, 'url' | 'include'>): Promise<Entry[] | { trouble: string }> {
  const page = await ctx.readPage(feed.url);
  const eventhouse = isEventhouseList(new URL(feed.url));
  if ('reason' in page) return eventhouse ? { trouble: page.reason } : [];
  if (!page.body) return { trouble: page.trouble ?? NO_BODY };
  if (eventhouse && (page.kind !== 'open' || !isEventhouseList(new URL(page.finalUrl))
    || !/data-eh-inline-no\s*=|현재 검색한 정보가 없습니다/.test(page.body))) {
    return { trouble: page.trouble ?? '이벤트하우스 목록을 확인할 수 없음' };
  }
  const entries = entriesOf(page.finalUrl, page.body);
  if (!feed.include) return entries;
  const include = new RegExp(feed.include);
  return entries.filter((e) => include.test(e.text));
}

function trackHost(ctx: Context, host: string, trouble: string | null): void {
  const streakKey = `unreadable_streak:${host}`;
  const previous = Number(ctx.store.getMeta(streakKey) ?? 0);
  const streak = trouble === null ? 0 : previous + 1;
  if (streak !== previous) ctx.store.setMeta(streakKey, String(streak));
  if (streak < UNREADABLE_RUNS_TO_REPORT) return;
  const key = `unreadable:${host}`;
  const today = kstDateTime(ctx.now()).slice(0, 10);
  if (ctx.store.getMeta(key) === today) return;
  ctx.store.setMeta(key, today);
  reportProblem(ctx, host, new Error(`목록을 ${streak}회 연속 읽지 못함. 마지막 오류: ${trouble}`));
}

async function scanFeed(ctx: Context, feed: Feed, budget: number, hosts: Map<string, string | null>): Promise<number> {
  const { learning } = ctx.store;
  const entries = await readEntries(ctx, feed);
  const host = new URL(feed.url).hostname;
  if ('trouble' in entries) {
    ctx.log(`${feed.url} 목록 읽기 실패: ${entries.trouble}`);
    if (hosts.get(host) !== null) hosts.set(host, entries.trouble);
    learning.recordScan(feed.url, false);
    return 0;
  }
  hosts.set(host, null);
  learning.recordScan(feed.url, entries.length === 0);
  if (entries.length === 0 && feed.origin === 'learned' && feed.empty_scans + 1 >= MAX_EMPTY_SCANS) learning.retireFeed(feed.url);
  const fresh = entries.filter((e) => !learning.isSeen(e.url)).slice(0, budget);
  const waiting = [...fresh];
  const candidates: Candidate[] = [];
  const done: { url: string; outcome: string }[] = [];
  const worker = async (): Promise<void> => {
    for (let entry = waiting.shift(); entry; entry = waiting.shift()) {
      try {
        const result = await toCandidate(ctx, feed, entry);
        if (typeof result !== 'string') candidates.push(result);
        done.push({ url: entry.url, outcome: typeof result === 'string' ? result : 'candidate' });
      } catch (err) {
        ctx.log(`${entry.url} 읽기 실패: ${err instanceof Error ? err.message : err}`);
      }
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  if (fresh.length > 0) await intake(ctx, `feed:${feed.url}`, candidates);
  for (const { url, outcome } of done) learning.markSeen(url, feed.url, outcome);
  return fresh.length;
}

export async function scan(ctx: Context): Promise<void> {
  seedFeeds(ctx);
  const hosts = new Map<string, string | null>();
  let budget = ctx.settings.feedItemsPerRun;
  for (const feed of ctx.store.learning.activeFeeds()) {
    if (budget <= 0) break;
    try {
      budget -= await scanFeed(ctx, feed, budget, hosts);
    } catch (err) {
      reportProblem(ctx, `${feed.name} 읽기 실패`, err);
    }
  }
  for (const [host, trouble] of hosts) trackHost(ctx, host, trouble);
}
