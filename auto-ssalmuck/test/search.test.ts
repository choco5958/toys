import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blogCandidates, search, videoCandidates } from '../src/collect/search.ts';
import { scan } from '../src/collect/scan.ts';
import { originalLink } from '../src/collect/relay.ts';
import { intake } from '../src/collect/intake.ts';
import { createPacer, createProbe } from '../src/shared/net.ts';
import { youtubeGate } from '../src/shared/youtube.ts';
import { verify } from '../src/verify/index.ts';
import { candidate, harness } from './helpers.ts';

const now = new Date('2026-12-27T03:00:00Z');
const post = 'https://blog.naver.com/writer/1';
const blog = (body: string, title = '무료 이벤트 모음'): string => `<meta property="og:title" content="${title}"><div class="se-main-container">${body}</div>`;
const video = (id: string, title: string, summary: string, channel = '공식 채널'): string =>
  `"videoRenderer":{"videoId":"${id}","title":{"runs":[{"text":${JSON.stringify(title)}}]},"ownerText":{"runs":[{"text":${JSON.stringify(channel)},"x":1}]},"detailedMetadataSnippets":[{"snippetText":{"runs":[{"text":${JSON.stringify(summary)}}]},"snippetHoverText":{"runs":[{"text":"동영상 설명에서 가져옴"}]}}]}`;

test('블로그 글에서 응모 폼과 기관 링크만 뽑고 지난 이벤트와 개인 링크는 뺀다', () => {
  const found = blogCandidates(blog(`
    <p>구청 퀴즈 이벤트 12월 30일 마감</p><a href="https://form.naver.com/response/a?x=1&amp;y=2">바로가기</a>
    <p>같은 폼</p><a href="https://form.naver.com/response/a">다시</a>
    <p>공단 설문 이벤트 12월 20일 마감</p><a href="https://docs.google.com/forms/d/e/old/viewform">참여</a>
    <p>박물관 댓글 추첨 1월 5일 마감</p><a href="https://museum.go.kr/event/1">안내</a>
    <p>이벤트 소식은 여기</p><a href="https://blog.naver.com/other/2">다른 글</a>
    <p>지도</p><a href="https://shop.test/1">가게</a>`), post, now);
  assert.deepEqual(found.map((c) => c.officialUrl), ['https://form.naver.com/response/a?x=1&y=2', 'https://museum.go.kr/event/1']);
  assert.deepEqual(found.map((c) => c.deadline), ['2026-12-30', '2027-01-05']);
  assert.equal(found[0]!.sourceUrl, post);
});

test('링크가 하나뿐이면 글 제목을 이벤트 제목으로 쓴다', () => {
  const [only] = blogCandidates(blog('<p>아래에서 신청하세요</p><a href="https://forms.gle/abc">신청</a>', '연구 설문 참여 기프티콘'), post, now);
  assert.equal(only!.title, '연구 설문 참여 기프티콘');
  assert.deepEqual(blogCandidates(blog('<a href="https://forms.gle/abc">상담</a>', '학원 상담 신청'), post, now), []);
});

test('영상 검색 결과에서 이벤트를 알리는 것만 넣고 당첨자 발표는 뺀다', () => {
  const html = [
    video('aaaaaaaaaaa', '[이벤트] 신제품 "소개"', '댓글을 남기면 추첨으로 커피를 드려요 기간 12.20 ~ 12.31'),
    video('bbbbbbbbbbb', '일상 브이로그', '구독해 주세요'),
    video('ccccccccccc', '구독자 이벤트 당첨자 발표', '축하합니다'),
  ].join(',');
  const found = videoCandidates(html, 'https://www.youtube.com/results', now);
  assert.deepEqual(found.map((c) => [c.officialUrl, c.title, c.organizer, c.deadline]), [['https://www.youtube.com/watch?v=aaaaaaaaaaa', '[이벤트] 신제품 "소개"', '공식 채널', '2026-12-31']]);
});

test('영상 제출이 명시적으로 필수인 검색 결과만 빼고 시청과 선택 제출은 남긴다', () => {
  const html = [
    video('aaaaaaaaaaa', '추첨 이벤트', '동영상 파일 제출 필수'),
    video('bbbbbbbbbbb', '블로그 체험단 이벤트', '후기에 영상 삽입 필수'),
    video('ccccccccccc', '댓글 이벤트', '영상 시청 필수'),
    video('ddddddddddd', '후기 이벤트', '사진 또는 영상 제출 필수'),
    video('eeeeeeeeeee', '퀴즈 이벤트', '영상 제출 필수 아님'),
  ].join(',');
  const found = videoCandidates(html, 'https://www.youtube.com/results', now);
  assert.deepEqual(found.map((c) => c.title), ['댓글 이벤트', '후기 이벤트', '퀴즈 이벤트']);
});

test('유튜브가 요청을 제한하면 쉬고 그동안 검수를 미룬다', async () => {
  const h = harness();
  const alerts: string[] = [];
  let visits = 0;
  const careful = youtubeGate(h.store, h.ctx.now, (message) => alerts.push(message), 0);
  h.ctx.readPage = careful(createProbe(async (url) => {
    visits++;
    return { status: 302, location: `https://www.google.com/sorry/index?continue=${url.href}` };
  }, []));
  await intake(h.ctx, 'test', [candidate({ officialUrl: 'https://youtu.be/aaaaaaaaaaa' })]);
  assert.equal(await verify(h.ctx, 5), 1);
  assert.equal(await verify(h.ctx, 5), 0);
  assert.equal(visits, 1);
  assert.equal(alerts.length, 1);
  assert.equal(h.store.byStatus('found')[0]!.canonical_url, 'https://www.youtube.com/watch?v=aaaaaaaaaaa');
  assert.deepEqual(h.ctx.problems, []);
});

test('최신글 검색은 본 글을 다시 읽지 않고 결과가 없으면 알린다', async () => {
  const h = harness();
  h.ctx.settings.searches = [{ channel: 'naver_blog', query: '이벤트 폼' }];
  h.ctx.settings.searchesPerRun = { naver_blog: 1, youtube: 0 };
  let reads = 0;
  h.ctx.readPage = async (url) => {
    if (url.startsWith('https://search.naver.com/')) return { kind: 'open', finalUrl: url, body: `<a href="${post}">글</a>` };
    reads++;
    return { kind: 'open', finalUrl: url, body: blog('<p>퀴즈 이벤트</p><a href="https://form.naver.com/response/a">응모</a>') };
  };
  await search(h.ctx);
  await search(h.ctx);
  assert.equal(reads, 1);
  assert.equal(h.store.byStatus('found').length, 1);
  assert.deepEqual(h.ctx.problems, []);
  h.ctx.readPage = async (url) => ({ kind: 'uncertain', finalUrl: url });
  await search(h.ctx);
  assert.match(h.ctx.problems[0]!, /네이버 블로그 검색 실패/);
});

test('모음 글에서 추첨 플랫폼과 주소만 적힌 링크를 찾고 못 찾은 이유를 남긴다', async () => {
  const h = harness();
  h.ctx.settings.feeds = [{ url: 'https://hub.test/', name: '모음', kind: 'aggregator', include: null }];
  const list = Array.from({ length: 5 }, (_, i) => `<a href="/e/${i}">경품 추첨 이벤트 ${i}번</a>`).join('');
  const links = ['<a href="https://gleam.io/abc/win">Brand</a>', '<a href="https://brand.test/1">https://brand.test/1</a>'];
  h.ctx.readPage = async (url) => ({ kind: 'open', finalUrl: url, body: url === 'https://hub.test/' ? list : `<h1>경품 추첨 이벤트 ${url.at(-1)}번 안내</h1>${links[Number(url.at(-1))] ?? ''}` });
  await scan(h.ctx);
  assert.deepEqual(h.store.byStatus('found').map((e) => e.canonical_url).sort(), ['https://brand.test/1', 'https://gleam.io/abc/win']);
  assert.deepEqual(h.store.learning.droppedSince(new Date(0)).map((r) => ({ ...r })), [{ outcome: '외부 링크 없음', n: 3 }]);
});

test('중간 소개 사이트는 원문 주소로 바꾸고 원문이 없으면 뺀다', async () => {
  const h = harness();
  const pages: Record<string, string> = {
    'https://eventmoa.net/event/1': '<h1>항공박물관 댓글 이벤트</h1><a href="https://museum.test/event">원본 보기</a>',
    'https://eventmoa.net/event/2': '<h1>팔로우 이벤트 안내</h1><a href="https://www.instagram.com/p/a">원본 보기</a>',
  };
  h.ctx.readPage = async (url) => ({ kind: 'open', finalUrl: url, body: pages[url] });
  const result = await intake(h.ctx, 'test', ['1', '2', '3'].map((id) => candidate({ title: `소개 ${id}`, officialUrl: `https://event.bapdodi.cloud/event/${id}` })));
  assert.deepEqual(result, { added: 2, duplicate: 0, rejected: 1 });
  assert.deepEqual(h.store.byStatus('found').map((e) => [e.title, e.canonical_url]), [
    ['항공박물관 댓글 이벤트', 'https://museum.test/event'],
    ['소개 3', 'https://event.bapdodi.cloud/event/3'],
  ]);
});

test('접속이 막힌 소스는 버리지 않고 3회 연속 실패부터 하루에 한 번 원인과 함께 알린다', async () => {
  const h = harness();
  h.ctx.settings.feeds = [];
  h.store.learning.addFeed({ url: 'https://hub.test/', name: '모음', kind: 'aggregator', include: null, origin: 'learned', status: 'active' });
  h.ctx.readPage = async (url) => ({ kind: 'uncertain', finalUrl: url, trouble: 'HTTP 403' });
  for (let i = 0; i < 2; i++) await scan(h.ctx);
  assert.deepEqual(h.ctx.problems, []);
  for (let i = 0; i < 6; i++) await scan(h.ctx);
  assert.equal(h.store.learning.activeFeeds().length, 1);
  assert.deepEqual(h.ctx.problems, ['hub.test: 목록을 3회 연속 읽지 못함. 마지막 오류: HTTP 403']);
});

test('같은 사이트의 목록이 하나라도 읽히면 연속 실패로 세지 않는다', async () => {
  const h = harness();
  h.ctx.settings.feeds = ['a', 'b'].map((path) => ({ url: `https://hub.test/${path}`, name: path, kind: 'aggregator' as const, include: null }));
  const logs: string[] = [];
  h.ctx.log = (message) => void logs.push(message);
  let healthy = true;
  h.ctx.readPage = async (url) => (healthy && url.endsWith('/b') ? { kind: 'open', finalUrl: url, body: '<p>없음</p>' } : { kind: 'uncertain', finalUrl: url, trouble: '응답 시간 초과' });
  for (let i = 0; i < 5; i++) await scan(h.ctx);
  assert.equal(logs.filter((l) => l === 'https://hub.test/a 목록 읽기 실패: 응답 시간 초과').length, 5);
  healthy = false;
  for (let i = 0; i < 2; i++) await scan(h.ctx);
  healthy = true;
  await scan(h.ctx);
  healthy = false;
  for (let i = 0; i < 2; i++) await scan(h.ctx);
  assert.deepEqual(h.ctx.problems, []);
});

test('같은 사이트는 간격을 두고 읽는다', async () => {
  const paced = createPacer(30)(async (url) => ({ kind: 'open', finalUrl: url }));
  const started = Date.now();
  await Promise.all(['https://a.test/1', 'https://a.test/2', 'https://a.test/3', 'https://b.test/1'].map(paced));
  const spent = Date.now() - started;
  assert.ok(spent >= 55 && spent < 500, String(spent));
});

test('글마다 제목이 같은 신청 사이트도 서로 다른 이벤트로 넣는다', async () => {
  const h = harness();
  h.ctx.settings.feeds = [{ url: 'https://trial.test/', name: '체험단', kind: 'official', include: null }];
  const list = Array.from({ length: 5 }, (_, i) => `<a href="/campaign/${i}">배송형 체험단 모집 제품 ${i}번</a>`).join('');
  h.ctx.readPage = async (url) => ({ kind: 'open', finalUrl: url, body: url === 'https://trial.test/' ? list : '<title>블로그 체험단 서비스</title>' });
  await scan(h.ctx);
  assert.equal(h.store.byStatus('found').length, 5);
});

test('소개 글에서 광고와 영상보다 주최사 링크를 먼저 고른다', () => {
  const html = '<a href="https://adpick.co.kr/shopping">바로가기</a><a href="https://short.test/ad">광고 응모는 맡기세요</a><a href="https://www.youtube.com/watch?v=a">참여 방법</a><a href="https://office.test/event">참여하기</a>';
  assert.equal(originalLink(html, 'https://hub.test/1'), 'https://office.test/event');
});
