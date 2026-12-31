import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Ask } from '../src/shared/ai.ts';
import { wins, type WinAnswer } from '../src/wins/index.ts';
import { harness, IDS, seed } from './helpers.ts';

const DAY = 24 * 60 * 60_000;
const nothing: WinAnswer = { announceAt: null, method: 'unknown', announced: false, resultUrl: null };

function applied(answers: WinAnswer[]) {
  let asked = 0;
  const ask: Ask = async (q) => q.schema.parse(answers[Math.min(asked++, answers.length - 1)]);
  const h = harness(ask);
  const id = seed(h, 1);
  h.store.transition(id, 'publishing', null, { worker: '피클' });
  h.store.transition(id, 'queued', null, { queue_ts: '1.1' });
  h.store.transition(id, 'applied', '완료');
  return { h, id, asked: () => asked, reports: () => h.slack.messages(IDS.report).map((m) => m.text ?? '') };
}

test('발표일을 기억했다가 다음 날 아침에 명단 주소를 한 번만 알린다', async () => {
  const { h, id, asked, reports } = applied([
    { ...nothing, announceAt: '2027-02-05', method: 'page' },
    { announceAt: '2027-02-05', method: 'page', announced: true, resultUrl: 'https://example.com/winners' },
  ]);
  await wins(h.ctx);
  assert.equal(h.store.wins.find(id)?.next_at, '2027-02-05T15:00:00.000Z');
  h.advance(30 * DAY);
  await wins(h.ctx);
  assert.equal(asked(), 1);
  assert.equal(reports().length, 0);
  h.advance(16 * DAY);
  await wins(h.ctx);
  assert.equal(reports().length, 1);
  assert.match(reports()[0]!, /발표가 올라옴[\s\S]*https:\/\/example\.com\/winners[\s\S]*결과 남기기/);
  h.advance(30 * DAY);
  await wins(h.ctx);
  assert.equal(asked(), 2);
});

test('개별 연락이면 발표일 뒤에 연락 확인을, 끝내 못 찾으면 직접 확인을 알린다', async () => {
  const contact = applied([{ ...nothing, announceAt: '2027-02-05', method: 'contact' }]);
  await wins(contact.h.ctx);
  contact.h.advance(46 * DAY);
  await wins(contact.h.ctx);
  assert.match(contact.reports()[0]!, /문자, 카카오톡, 메일 확인/);

  const lost = applied([nothing]);
  for (let i = 0; i < 12; i++) {
    await wins(lost.h.ctx);
    lost.h.advance(8 * DAY);
  }
  assert.equal(lost.reports().length, 1);
  assert.match(lost.reports()[0]!, /발표를 찾지 못함/);
  assert.equal(lost.h.store.wins.find(lost.id)?.state, 'given_up');
});

test('마감 전에는 발표됐다는 답을 믿지 않고, 위험한 주소와 전송 실패는 알림 완료로 치지 않는다', async () => {
  const early = applied([{ announceAt: null, method: 'page', announced: true, resultUrl: 'https://example.com/old' }]);
  await wins(early.h.ctx);
  assert.equal(early.reports().length, 0);

  const unsafe = applied([{ announceAt: null, method: 'page', announced: true, resultUrl: 'http://10.0.0.1/' }]);
  unsafe.h.advance(45 * DAY);
  await wins(unsafe.h.ctx);
  assert.equal(unsafe.reports().length, 0);

  const broken = applied([{ announceAt: null, method: 'page', announced: true, resultUrl: 'https://example.com/w' }]);
  broken.h.advance(45 * DAY);
  broken.h.slack.failNextPost = 'before';
  await assert.rejects(wins(broken.h.ctx));
  assert.equal(broken.h.store.wins.find(broken.id), null);
  await wins(broken.h.ctx);
  assert.equal(broken.reports().length, 1);
});
