import { createHash } from 'node:crypto';
import { z } from 'zod';
import { seedStrategies } from '../collect/research.ts';
import { readEntries, seedFeeds } from '../collect/scan.ts';
import { seedSearches } from '../collect/search.ts';
import { reportProblem, type Context } from '../context.ts';
import { SEARCH_CHANNELS } from '../db/learning.ts';
import { renderPrompt } from '../prompts.ts';
import { escapeText } from '../shared/slack.ts';
import { kstDateTime } from '../shared/time.ts';
import { canonicalize } from '../shared/url.ts';

const LENS_CURSOR = 'lens_cursor';
const MIN_ENTRIES = 3;

export const planSchema = z.object({
  feeds: z.array(z.object({ url: z.string(), name: z.string(), kind: z.enum(['aggregator', 'official']) })),
  strategies: z.array(z.object({ name: z.string(), engine: z.enum(['codex', 'claude']), scope: z.string() })),
  searches: z.array(z.object({ channel: z.enum(SEARCH_CHANNELS), query: z.string() })),
});
export type Plan = z.infer<typeof planSchema>;

export interface Improvement {
  feeds: string[];
  strategies: string[];
  searches: string[];
}

export async function applyPlan(ctx: Context, plan: Plan): Promise<Improvement> {
  const { learning } = ctx.store;
  const done: Improvement = { feeds: [], strategies: [], searches: [] };
  const active = new Map(learning.activeStrategies().map((s) => [s.key, s]));

  const queries = new Set(learning.searches().map((s) => `${s.channel}|${s.query}`));
  for (const { channel, query } of plan.searches) {
    const text = query.replace(/\s+/g, ' ').trim();
    const key = `${channel}|${text}`;
    if (text.length < 2 || text.length > 60 || queries.has(key) || queries.size >= ctx.settings.maxSearches) continue;
    learning.addSearch(channel, text, 'learned');
    queries.add(key);
    done.searches.push(text);
  }
  for (const { name, engine, scope } of plan.strategies) {
    const key = `learned:${createHash('sha256').update(name.replace(/\s+/g, '').toLowerCase()).digest('hex').slice(0, 10)}`;
    if (active.size >= ctx.settings.maxStrategies || active.has(key) || scope.trim().length < 20) continue;
    learning.addStrategy({ key, name: name.trim().slice(0, 40), engine, scope: scope.trim().slice(0, 600), origin: 'learned' });
    const added = learning.activeStrategies().find((s) => s.key === key);
    if (!added) continue;
    active.set(key, added);
    done.strategies.push(added.name);
  }

  const known = new Set(learning.feeds().map((f) => f.url));
  for (const feed of plan.feeds) {
    let url: string;
    try {
      url = canonicalize(feed.url);
    } catch {
      continue;
    }
    if (!url.startsWith('https://') || known.has(url) || learning.activeFeeds().length >= ctx.settings.maxFeeds) continue;
    known.add(url);
    let count = 0;
    try {
      const entries = await readEntries(ctx, { url, include: null });
      count = 'trouble' in entries ? 0 : entries.length;
    } catch (err) {
      ctx.log(`${url} 시험 실패: ${err instanceof Error ? err.message : err}`);
    }
    const usable = count >= MIN_ENTRIES;
    learning.addFeed({ url, name: feed.name.trim().slice(0, 40), kind: feed.kind, include: null, origin: 'learned', status: usable ? 'active' : 'unusable' });
    if (usable) done.feeds.push(`${feed.name.trim().slice(0, 40)}(${count})`);
  }
  return done;
}

function nextLenses(ctx: Context): string[] {
  const { lenses, lensesPerRun } = ctx.settings;
  const start = Number(ctx.store.getMeta(LENS_CURSOR) ?? 0) % lenses.length;
  const count = Math.min(lensesPerRun, lenses.length);
  ctx.store.setMeta(LENS_CURSOR, String((start + count) % lenses.length));
  return Array.from({ length: count }, (_, i) => lenses[(start + i) % lenses.length]!);
}

export async function learn(ctx: Context): Promise<void> {
  seedFeeds(ctx);
  seedStrategies(ctx);
  seedSearches(ctx);
  const { learning } = ctx.store;
  const feeds = learning.feeds();
  for (const feed of feeds) {
    if (feed.origin === 'learned' && feed.status === 'active' && feed.scans >= 20) {
      const result = learning.yieldOf(`feed:${feed.url}`);
      if (result.found >= 20 && result.passed === 0) learning.retireFeed(feed.url);
    }
  }
  const total: Improvement = { feeds: [], strategies: [], searches: [] };
  const plans = await Promise.allSettled(
    nextLenses(ctx).map((lens, i) =>
      ctx.ask({
        engine: i % 2 === 0 ? 'codex' : 'claude',
        task: 'learn',
        prompt: renderPrompt('learn', {
          NOW: kstDateTime(ctx.now()),
          LENS: lens,
          FEEDS: JSON.stringify(feeds.map((f) => ({ url: f.url, name: f.name, status: f.status, ...learning.yieldOf(`feed:${f.url}`) }))),
          STRATEGIES: JSON.stringify(learning.activeStrategies().map((s) => s.name)),
          SEARCHES: JSON.stringify(learning.searches().map((s) => `${s.channel}: ${s.query}`)),
          HOSTS: JSON.stringify(learning.frequentSourceHosts(40)),
          REJECTIONS: JSON.stringify(learning.rejectionReasons(15)),
        }),
        schema: planSchema,
        web: true,
        timeoutMs: 20 * 60_000,
      }),
    ),
  );
  for (const plan of plans) {
    if (plan.status === 'rejected') {
      reportProblem(ctx, '자기개선 실패', plan.reason);
      continue;
    }
    const done = await applyPlan(ctx, plan.value);
    for (const key of ['feeds', 'strategies', 'searches'] as const) total[key].push(...done[key]);
  }
  const lines = [
    ['새 소스', total.feeds], ['새 전략', total.strategies], ['새 검색어', total.searches],
  ] as const;
  const text = lines.filter(([, items]) => items.length > 0).map(([label, items]) => `${label} ${items.length}: ${escapeText(items.join(', ')).slice(0, 300)}`);
  ctx.log(text.join(' | ') || '이번에는 바꾼 것 없음');
  if (text.length > 0) await ctx.slack.post(ctx.ids.talk, text.join('\n'), { name: '자기개선', icon: ':seedling:' });
}
