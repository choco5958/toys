import type { Context } from '../context.ts';
import type { Strategy } from '../db/learning.ts';
import { renderPrompt } from '../prompts.ts';
import { kstDateTime } from '../shared/time.ts';
import { candidateListSchema, type Candidate } from '../types.ts';

export function seedStrategies(ctx: Context): void {
  for (const scout of ctx.settings.scouts) ctx.store.learning.addStrategy({ ...scout, origin: 'seed' });
}

function pickRandom<T>(items: T[], count: number): T[] {
  const pool = [...items];
  return Array.from({ length: Math.min(count, pool.length) }, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]!);
}

export const scannedHosts = (ctx: Context): string[] =>
  [...new Set(ctx.store.learning.activeFeeds().filter((f) => f.kind === 'aggregator').map((f) => new URL(f.url).hostname))];

export function nextScouts(ctx: Context): Strategy[] {
  seedStrategies(ctx);
  const active = ctx.store.learning.activeStrategies();
  const rested = active.splice(0, Math.ceil(ctx.settings.scoutsPerRun / 2));
  const chosen = [...rested, ...pickRandom(active, ctx.settings.scoutsPerRun - rested.length)];
  for (const scout of chosen) ctx.store.learning.markRun(scout.key);
  return chosen;
}

export async function research(ctx: Context, scout: Strategy): Promise<Candidate[]> {
  const limit = ctx.settings.eventsPerScout;
  const answer = await ctx.ask({
    engine: scout.engine,
    task: 'research',
    prompt: renderPrompt('research', {
      NOW: kstDateTime(ctx.now()),
      LIMIT: String(limit),
      SOURCES: `${scout.name}: ${scout.scope}`,
      SCANNED_HOSTS: scannedHosts(ctx).join(', '),
      LESSONS: JSON.stringify({ tips: ctx.store.lessons(10), oftenRejected: ctx.store.learning.rejectionReasons(10) }),
      KNOWN_EVENTS: JSON.stringify(ctx.store.recent(200)),
    }),
    schema: candidateListSchema,
    web: true,
    timeoutMs: 25 * 60_000,
  });
  return answer.events.slice(0, limit);
}
