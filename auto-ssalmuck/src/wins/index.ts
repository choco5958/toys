import { z } from 'zod';
import { reportProblem, type Context } from '../context.ts';
import type { WinCheck } from '../db/wins.ts';
import { renderPrompt } from '../prompts.ts';
import { isExhausted } from '../shared/fallback.ts';
import { escapeText } from '../shared/slack.ts';
import { days, kstDate, kstDateTime, kstDayStart, parseDeadline } from '../shared/time.ts';
import type { EventRow } from '../types.ts';
import { safeDestination } from '../verify/destination.ts';
import { inspectPages } from '../verify/page.ts';

const PER_RUN = 20;
const CONCURRENCY = 3;
const MAX_TRIES = 4;

const answerSchema = z.object({
  announceAt: z.string().nullable(),
  method: z.enum(['page', 'contact', 'unknown']),
  announced: z.boolean(),
  resultUrl: z.string().nullable(),
});
export type WinAnswer = z.infer<typeof answerSchema>;

export interface WinPlan {
  check: WinCheck;
  notice: { kind: 'announced' | 'contact' | 'lost_track'; url: string | null } | null;
}

export function planWin(event: EventRow, previous: WinCheck | null, answer: WinAnswer, now: Date): WinPlan {
  const announceAt = parseDeadline(answer.announceAt) ?? (previous?.announce_at ? new Date(previous.announce_at) : null);
  const deadline = event.deadline_at ? new Date(event.deadline_at) : null;
  const base = { event_id: event.id, announce_at: announceAt?.toISOString() ?? null, tries: previous?.tries ?? 0 };
  const done = (kind: 'announced' | 'contact' | 'lost_track', url: string | null): WinPlan => ({
    check: { ...base, state: kind === 'lost_track' ? 'given_up' : 'notified', next_at: null }, notice: { kind, url },
  });
  const wait = (at: Date, tries = base.tries): WinPlan => ({ check: { ...base, tries, state: 'waiting', next_at: at.toISOString() }, notice: null });

  const closed = deadline === null || deadline < now;
  if (closed && answer.announced && answer.resultUrl && safeDestination(answer.resultUrl)) return done('announced', answer.resultUrl);
  // 발표는 그날 중에 나오므로 다음 날 아침 실행에서 확인한다.
  if (announceAt) {
    const morningAfter = new Date(kstDayStart(announceAt).getTime() + days(1));
    if (morningAfter > now) return wait(morningAfter);
    if (answer.method === 'contact') return done('contact', null);
  } else if (deadline && !closed) {
    return wait(new Date(kstDayStart(deadline).getTime() + days(8)));
  }
  const tries = base.tries + 1;
  return tries >= MAX_TRIES ? done('lost_track', null) : wait(new Date(kstDayStart(now).getTime() + days(announceAt ? 2 : 7)), tries);
}

const HEADING = {
  announced: '발표가 올라옴. 명단에서 확인',
  contact: '발표일이 지남. 문자, 카카오톡, 메일 확인',
  lost_track: '발표를 찾지 못함. 직접 확인',
} as const;

async function describe(ctx: Context, event: EventRow, plan: WinPlan): Promise<string> {
  const url = plan.notice!.url ?? event.official_source ?? event.entry_url ?? event.canonical_url;
  const link = `<${escapeText(url).replaceAll('|', '%7C')}|${escapeText(event.title.slice(0, 40))}>`;
  const day = plan.check.announce_at ? ` 발표 ${kstDate(new Date(plan.check.announce_at)).slice(5).replace('-', '/')}` : '';
  const channel = event.worker ? ctx.ids.workerQueue[event.worker] : ctx.ids.queue;
  const thread = event.queue_ts ? await ctx.slack.permalink(channel, event.queue_ts).catch(() => null) : null;
  return `- ${event.id} ${link}${day} / ${escapeText(event.prize.slice(0, 40))}${thread ? ` / <${thread}|결과 남기기>` : ''}`;
}

export async function wins(ctx: Context): Promise<void> {
  const pending = ctx.store.wins.dueIds().slice(0, PER_RUN).map((id) => ctx.store.get(id));
  const plans: { event: EventRow; plan: WinPlan }[] = [];
  const worker = async (): Promise<void> => {
    for (let event = pending.shift(); event; event = pending.shift()) {
      try {
        const pages = await inspectPages(ctx.readPage, event.official_source ?? event.canonical_url);
        const { title, organizer, prize, deadline_at: deadline, canonical_url: url, official_source: officialSource } = event;
        const answer = await ctx.ask({
          engine: 'codex', task: 'verify', schema: answerSchema, web: true, timeoutMs: 6 * 60_000,
          prompt: renderPrompt('wins', { NOW: kstDateTime(ctx.now()), EVENT_JSON: JSON.stringify({ title, organizer, prize, deadline, url, officialSource }), PAGES: JSON.stringify(pages) }),
        });
        const plan = planWin(event, ctx.store.wins.find(event.id), answer, ctx.now());
        if (plan.notice) plans.push({ event, plan });
        else ctx.store.wins.save(plan.check);
        ctx.log(`${event.id} 당첨 확인: ${plan.notice ? HEADING[plan.notice.kind] : `${kstDate(new Date(plan.check.next_at!))} 에 다시 봄`}`);
      } catch (err) {
        reportProblem(ctx, `${event.id} 당첨 확인 실패`, err);
        if (isExhausted(err)) pending.length = 0;
      }
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  if (plans.length === 0) return;

  const lines = [`<@${ctx.ids.owner}> *당첨 확인할 이벤트 ${plans.length}건*`];
  for (const kind of ['announced', 'contact', 'lost_track'] as const) {
    const group = plans.filter((p) => p.plan.notice!.kind === kind);
    if (group.length > 0) lines.push(`*${HEADING[kind]}*`, ...(await Promise.all(group.map((p) => describe(ctx, p.event, p.plan)))));
  }
  lines.push('확인한 뒤 요청 글의 스레드에 `당첨` 또는 `미당첨` 을 남기면 기록됨');
  await ctx.slack.post(ctx.ids.report, lines.join('\n'));
  for (const { plan } of plans) ctx.store.wins.save(plan.check);
}
