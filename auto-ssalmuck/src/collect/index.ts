import { reportProblem, type Context } from '../context.ts';
import { isExhausted } from '../shared/fallback.ts';
import { hours } from '../shared/time.ts';
import { intake } from './intake.ts';
import { discoveryLeads, type LeadBatch } from './leads.ts';
import { nextScouts, research } from './research.ts';
import { readSlackCandidates } from './slack-candidates.ts';

export async function collectMuse(ctx: Context): Promise<void> {
  try {
    const muse = await readSlackCandidates(ctx);
    await intake(ctx, 'muse', muse.candidates);
    muse.commit();
  } catch (err) {
    reportProblem(ctx, '뮤즈 후보 읽기 실패', err);
  }
}

export async function collect(ctx: Context): Promise<void> {
  ctx.store.queueSourceReviews(new Date(ctx.now().getTime() + hours(ctx.settings.minHoursLeft)), ctx.settings.verifyConcurrency);
  await collectMuse(ctx);
  const waiting: LeadBatch[] = [...await discoveryLeads(ctx), ...nextScouts(ctx)];
  const worker = async (): Promise<void> => {
    for (let scout = waiting.shift(); scout; scout = waiting.shift()) {
      try {
        await intake(ctx, scout.key, await research(ctx, scout));
        scout.complete?.();
      } catch (err) {
        reportProblem(ctx, `${scout.name} 수집 실패`, err);
        if (isExhausted(err)) {
          for (const skipped of [scout, ...waiting.splice(0)]) ctx.store.learning.undoRun(skipped.key);
          return;
        }
      }
    }
  };
  await Promise.all(Array.from({ length: ctx.settings.scoutConcurrency }, worker));
}
