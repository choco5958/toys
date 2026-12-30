import assert from 'node:assert/strict';
import { test } from 'node:test';
import { entriesOf } from '../src/collect/entries.ts';
import { readEntries, scan } from '../src/collect/scan.ts';
import { harness } from './helpers.ts';

const website = 'https://www.eventhouse.kr/sites/website.php?view=1';
const youtube = 'https://www.eventhouse.kr/sites/youtube.php?view=1';
const feed = { url: website, name: '이벤트하우스', kind: 'aggregator', include: null } as const;
const catalog = (no: number) => `https://www.eventhouse.kr/sites/catalog.php?no=${no}`;
const ad = `<div class="eh-mag-card eh-mag-premium" data-eh-ad-grade="1">
  <a href="/sites/fgo.php?fnum=324278-af3e0225&amp;go=2&amp;ban=1&amp;bkey=1234">추천 광고 이벤트</a>
  <a href="https://ad.test/apply">경품 이벤트 응모</a></div>`;
const hospital = `<div class='list_row eh-news-row' data-eh-inline-slot='d2' data-eh-inline-no='324388'>
  <div class='list_no'><a href='./catalog.php?no=324388' class='eh-number-popup' data-event-no='324388'
    data-event-title='[세란병원] 세란닥터스 구독 인증하고 아메리카노 받자 이벤트!!'><span class='eh-number-normal'>76</span></a></div>
  <div class='list_entry eh-mobile-entry'><a class="eh-list-entry-link" data-eh-fgo-no="324388" href="./fgo.php?fnum=324388-9fa37034&amp;go=2">
    <span class="eh-list-entry-status" data-closed="0" data-state="apply">응모</span></a></div>
  <div class='list_day'><span class='eh-list-deadline-digits'>12/31</span></div></div>
  <div class='list_detail eh-point-detail' id='d2'><div class='eh-event-content eh-test-detail'>
    <a href='./fgo.php?fnum=324388-9fa37034&go=1'><span class='eh-company-name-text'>세란병원 </span></a>
    <a data-eh-fgo-no='324388' href='./fgo.php?fnum=324388-9fa37034&go=4'>폼주소</a>
    <a class='eh-summary-platform' href='./?view=1&amp;pid=1'>웹사이트</a>
    <ul class='eh-gift-items'><li><span class='eh-gift-name'>컴포즈커피 아이스 아메리카노</span></li></ul>
    <div class='eh-test-winners'><span>당첨인원</span><strong>100명</strong></div>
    <ol class='eh-method-steps'><li>세란닥터스 유튜브 구독</li><li>구독 인증사진 네이버폼 첨부</li><li>이름 연락처 입력 후 제출</li></ol>
    <div class="eh-ad-slot">${ad}</div></div></div>`;
const video = `<div class='list_row eh-news-row' data-eh-inline-slot='d1' data-eh-inline-no='324382'>
  <div class='list_no'><a href='./catalog.php?no=324382' class='eh-number-popup' data-event-no='324382'
    data-event-title='[한국잡월드] 미래직업관 뮤직비디오 댓글 이벤트!!'><span class='eh-number-normal'>54</span></a></div>
  <span class='eh-list-deadline-digits'>01/03</span></div>
  <div class='list_detail eh-point-detail' id='d1'><div class='eh-detail-youtube'><div><button type='button' data-video='LpszriPO_Gk' aria-label='유튜브 동영상 재생'></button></div></div>
  <a class='eh-point-action' data-eh-fgo-no='324382' href='./fgo.php?fnum=324382-ca89b2eb&amp;go=2'>응모하기</a>
  <a class='eh-summary-platform' href='./?view=1&amp;pid=9'>유튜브</a>
  <span class='eh-gift-name'>치킨 상품권</span><span class='eh-gift-name'>커피 기프티콘</span>
  <div class='eh-test-winners'><span>당첨인원</span><strong>00명</strong></div>
  <ol class='eh-method-steps'><li>유튜브 구독</li><li>영상 댓글 작성</li></ol></div>`;

test('이벤트하우스는 같은 행의 카탈로그와 응모/폼 번호만 묶고 추천 광고와 중복을 무시한다', () => {
  const crossed = `<a href='./fgo.php?fnum=324388-9fa37034&amp;go=4'>폼주소</a>`;
  const entries = entriesOf(website, `${ad}${video}${crossed}${hospital}${video}`);
  assert.deepEqual(entries.map((entry) => entry.url), [catalog(324382), catalog(324388)]);
  assert.doesNotMatch(entries[0]!.eventhouse!.title, /폼 안내|광고|세란병원/);
  assert.match(entries[1]!.eventhouse!.title, /폼 안내/);
  assert.doesNotMatch(JSON.stringify(entries), /fgo\.php|ad\.test|login/);
  assert.deepEqual(entriesOf(website, video.replace('no=324382', 'no=999999')), []);
  assert.deepEqual(entriesOf(website, video.replace('fnum=324382', 'fnum=324388')), []);
  assert.deepEqual(entriesOf(website, video.replace('&amp;go=2', '&amp;go=2&amp;ban=1')), []);
  assert.deepEqual(entriesOf(website, video.replace('./fgo.php', 'https://other.test/sites/fgo.php')), []);
});

test('공개 영상은 원문 후보로, 회원 전용 중계만 있는 행은 원문 대조용 카탈로그로 남긴다', async () => {
  const { ctx, store } = harness();
  ctx.settings.feeds = [feed, { ...feed, url: youtube }];
  const requests: string[] = [];
  ctx.readPage = async (url) => {
    requests.push(url);
    return { kind: 'open', finalUrl: url, body: url === website ? hospital : video };
  };
  ctx.probe = async (url) => {
    requests.push(url);
    return { kind: 'blocked', reason: '중계기 차단' };
  };
  await scan(ctx);
  assert.deepEqual(requests, [website, youtube]);
  const found = store.byStatus('found');
  assert.equal(found.length, 2);
  const web = found.find((row) => row.canonical_url === catalog(324388))!;
  assert.deepEqual(store.introducedAt(web.id), [catalog(324388)]);
  assert.equal(web.official_source, null);
  assert.equal(web.organizer, '세란병원');
  assert.equal(web.prize, '컴포즈커피 아이스 아메리카노');
  assert.equal(web.winner_count, 100);
  assert.match(web.title, /구독 인증사진 네이버폼 첨부/);
  assert.equal(web.deadline_at, '2026-12-31T14:59:59.000Z');
  const yt = found.find((row) => row.canonical_url === 'https://www.youtube.com/watch?v=LpszriPO_Gk')!;
  assert.deepEqual(store.introducedAt(yt.id), [catalog(324382)]);
  assert.equal(yt.organizer, '한국잡월드');
  assert.equal(yt.prize, '치킨 상품권, 커피 기프티콘');
  assert.equal(yt.winner_count, null);
  assert.equal(yt.deadline_at, '2027-01-03T14:59:59.000Z');
});

test('차단과 로그인 전환은 빈 목록이나 처리 완료로 기록하지 않고 복구 후 다시 수집한다', async () => {
  const { ctx, store } = harness();
  ctx.settings.feeds = [];
  store.learning.addFeed({ ...feed, origin: 'learned', status: 'active' });
  ctx.readPage = async () => ({ kind: 'blocked', reason: '접속 차단' });
  for (let i = 0; i < 6; i++) await scan(ctx);
  assert.equal(store.learning.activeFeeds()[0]?.empty_scans, 0);
  ctx.readPage = async () => ({ kind: 'open', finalUrl: 'https://www.eventhouse.kr/login/index.php', body: hospital });
  await scan(ctx);
  assert.equal(store.learning.isSeen(catalog(324388)), false);
  ctx.readPage = async (url) => ({ kind: 'open', finalUrl: url, body: `${ad}현재 검색한 정보가 없습니다.` });
  assert.deepEqual(await readEntries(ctx, feed), []);
  ctx.readPage = async (url) => ({ kind: 'open', finalUrl: url, body: hospital });
  await scan(ctx);
  assert.equal(store.byStatus('found')[0]?.canonical_url, catalog(324388));
});

test('마감, 필수 구매, 채널 추가는 제외하고 선택 참여 조건은 검수에 남긴다', async () => {
  const { ctx, store } = harness();
  ctx.settings.feeds = [feed];
  const listing = [
    hospital.replace('data-closed="0"', 'data-closed="1"'),
    hospital.replaceAll('324388', '324390').replace('구독 인증사진', '제품 구매 인증'),
    hospital.replaceAll('324388', '324391').replace('구독 인증사진', '카카오톡 채널 추가'),
    hospital.replaceAll('324388', '324392').replace('12/31', '12/01'),
    video.replace('</ol>', '<li>선택조건 공식 SNS 팔로우</li></ol>'),
  ].join('');
  ctx.readPage = async (url) => ({ kind: 'open', finalUrl: url, body: listing });
  await scan(ctx);
  assert.deepEqual(store.byStatus('found').map((row) => row.organizer), ['한국잡월드']);
  assert.match(store.byStatus('found')[0]!.title, /선택조건 공식 SNS 팔로우/);
});
