import assert from 'node:assert/strict';
import { test } from 'node:test';
import { search, videoCandidates } from '../src/collect/search.ts';
import { rememberYoutubeChannel } from '../src/collect/youtube-channels.ts';
import { hours } from '../src/shared/time.ts';
import { youtubeGate } from '../src/shared/youtube.ts';
import { harness } from './helpers.ts';

const official = `UC${'A'.repeat(22)}`;
const other = `UC${'B'.repeat(22)}`;
const feed = `https://www.youtube.com/feeds/videos.xml?channel_id=${official}`;
const watch = (id: string): string => `https://www.youtube.com/watch?v=${id}`;
const owner = (browseId: string) => ({ runs: [{ text: '공식 채널', navigationEndpoint: { browseEndpoint: { browseId } } }] });
const video = (videoId: string, title: string, summary = '', channel = official): string => JSON.stringify({
  videoRenderer: {
    thumbnail: { navigationEndpoint: { browseEndpoint: { browseId: other } } }, videoId,
    title: { runs: [{ text: title }] }, ownerText: owner(channel),
    detailedMetadataSnippets: [{ snippetText: { runs: [{ text: summary }] } }],
  },
});

function entry(id: string, title: string, summary: string, channel = official, published = '2026-12-21T06:00:00Z'): string {
  return `<entry><yt:videoId>${id}</yt:videoId><yt:channelId>${channel}</yt:channelId><title>${title}</title>
    <link rel="alternate" href="https://unrelated.test/"/><published>${published}</published>
    <media:group><media:description>${summary}</media:description></media:group></entry>`;
}

function youtube() {
  const h = harness();
  h.ctx.settings.searches = [{ channel: 'youtube', query: '구독자 선물' }];
  h.ctx.settings.searchesPerRun = { naver_blog: 0, youtube: 1 };
  return h;
}

test('제목과 설명에서 응모 보상을 찾고 당첨 공지와 종료된 행사는 제외한다', () => {
  const html = [
    video('aaaaaaaaaaa', '한 해 결산 {"Q&A"} 구독자선물'),
    video('bbbbbbbbbbb', '오늘의 산책', '정답을 댓글로 남겨주세요. 10분께 커피 기프티콘을 드립니다! 당첨자 발표: 12월 31일'),
    video('ccccccccccc', '구독자 경품 당첨 발표'),
    video('ddddddddddd', '선물 추첨 결과 공개'),
    video('eeeeeeeeeee', '댓글 이벤트', '참여가 마감되었습니다.'),
    video('fffffffffff', '상품권 현명하게 쓰는 법', '커피를 샀어요'),
    video('ggggggggggg', '구독자 선물 이벤트', '영상 파일 제출 필수'),
    video('hhhhhhhhhhh', '이벤트', '12월 19일 마감'),
    video('iiiiiiiiiii', '댓글 이벤트 마감 임박', '12월 31일 마감'),
    video('jjjjjjjjjjj', '구독자 선물 언박싱'),
    video('kkkkkkkkkkk', '연말 소식', '댓글 이벤트 당첨자 발표입니다.'),
    video('lllllllllll', '구독자를 위한 깜짝 선물', '12월 31일 당첨자 발표'),
  ].join(',');
  const found = videoCandidates(html, 'https://www.youtube.com/results', new Date('2026-12-22T00:00:00Z'));
  assert.deepEqual(found.map((c) => c.title), ['한 해 결산 {"Q&A"} 구독자선물', '오늘의 산책', '댓글 이벤트 마감 임박', '구독자를 위한 깜짝 선물']);
});

test('검색 결과를 영상 단위로 분리하고 소유자만 연결한다', () => {
  const html = [
    '"videoRenderer":{"videoId":"broken',
    JSON.stringify({ videoRenderer: { videoId: 'aaaaaaaaaaa', title: { simpleText: '구독자 선물' }, longBylineText: owner(official) } }, null, 2),
    JSON.stringify({ videoRenderer: { videoId: 'bbbbbbbbbbb', title: { simpleText: '여행' } }, snippetText: { runs: [{ text: '댓글 이벤트' }] } }),
    video('ccccccccccc', '댓글 추첨'),
    JSON.stringify({ videoRenderer: { videoId: 'ddddddddddd', title: { simpleText: '즐거운 하루' }, descriptionSnippet: { runs: [{ text: '설문 참여 시 문화상품권' }] } } }),
  ].join(',');
  const found = videoCandidates(html, 'https://www.youtube.com/results', new Date('2026-12-22T00:00:00Z'));
  assert.deepEqual(found.map((c) => [c.title, c.channelId]), [['구독자 선물', official], ['댓글 추첨', official], ['즐거운 하루', undefined]]);
});

test('동명이거나 검수에서 탈락한 채널 대신 통과한 영상의 실제 채널만 추적하고 설명에만 있는 행사를 검수로 보낸다', async () => {
  const h = youtube();
  const reads: string[] = [];
  const results = [video('aaaaaaaaaaa', '구독자 선물'), video('bbbbbbbbbbb', '댓글 추첨', '', other), video('ccccccccccc', '시청자 이벤트', '', 'UCbad&x=1')].join(',');
  let description = '다음 소식도 기대해 주세요';
  h.ctx.readPage = async (url) => {
    if (url.includes('/results?')) return { kind: 'open', finalUrl: url, body: results };
    reads.push(url);
    const xml = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom">
      ${entry('aaaaaaaaaaa', '구독자 선물', '검색과 중복')}
      ${entry('ddddddddddd', '산 &amp; 바다', '<![CDATA[퀴즈 정답을 남기면 50분께 커피 쿠폰을 드려요. 12월 31일 마감]]>')}
      ${entry('eeeeeeeeeee', '희망 소식', description)}
      ${entry('fffffffffff', '경품 당첨자 발표', '축하합니다')}
      ${entry('ggggggggggg', '다른 채널 이벤트', '', other)}
      ${entry('hhhhhhhhhhh', '작년 경품 행사', '', official, '2025-12-21T06:00:00Z')}
      ${entry('bad&id=1', '댓글 이벤트', '')}
    </feed>`;
    return { kind: 'open', finalUrl: url, body: xml };
  };
  await search(h.ctx);
  assert.deepEqual(reads, []);
  for (const row of h.store.byStatus('found')) h.store.transition(row.id, row.canonical_url === watch('bbbbbbbbbbb') ? 'rejected' : 'approved', '검수');
  await search(h.ctx);
  await search(h.ctx);
  assert.deepEqual(reads, [feed]);
  const [fresh] = h.store.byStatus('found');
  assert.deepEqual(h.store.byStatus('found').map((e) => [e.canonical_url, e.title, e.organizer, e.deadline_at]), [
    [watch('ddddddddddd'), '산 & 바다', '공식 채널', '2026-12-31T14:59:59.000Z'],
  ]);
  assert.deepEqual(h.store.introducedAt(fresh!.id), [feed]);
  description = '시청자 선물 안내';
  h.advance(hours(6));
  await search(h.ctx);
  assert.deepEqual(h.store.byStatus('found').map((e) => e.title).sort(), ['산 & 바다', '희망 소식']);
  assert.deepEqual(h.ctx.problems, []);
});

test('검색 중단과 별개로 검수에서 학습한 채널을 순환하며 일시 실패 후 다시 수집한다', async () => {
  const h = youtube();
  const ids = Array.from({ length: 5 }, (_, i) => `UC${String(i).repeat(22)}`);
  for (const [i, channelId] of ids.entries()) {
    const url = watch(String(i).repeat(11));
    const { id } = h.store.add({
      title: `응모 ${i}`, organizer: '기관', canonicalUrl: url, prize: '상품권', winnerCount: 10, deadline: null,
      requiredInfo: [], loginProvider: null, source: 'scan', sourceUrl: url,
    });
    h.store.transition(id, 'approved', '검수');
    rememberYoutubeChannel(h.ctx, url, channelId, '기관');
  }
  const reads: string[] = [];
  h.ctx.readPage = async (url) => {
    if (url.includes('/results?')) return { kind: 'uncertain', finalUrl: url };
    const id = new URL(url).searchParams.get('channel_id')!;
    reads.push(id);
    if (reads.length === 1) return { kind: 'uncertain', finalUrl: url, trouble: 'HTTP 503' };
    const body = id === ids[0] ? `<feed>${entry('zzzzzzzzzzz', '복구 후 이벤트', '', id)}</feed>` : '<feed></feed>';
    return { kind: 'open', finalUrl: url, body };
  };
  await search(h.ctx);
  assert.deepEqual(reads, ids.slice(0, 4));
  h.advance(hours(1));
  await search(h.ctx);
  assert.deepEqual(reads, [...ids, ids[0]]);
  assert.deepEqual(h.store.byStatus('found').map((e) => e.canonical_url), [watch('zzzzzzzzzzz')]);
});

test('채널 피드 요청 제한 시 다른 피드와 검색도 쉬고 해제 후 누락 없이 재개한다', async () => {
  const h = youtube();
  const results = [video('aaaaaaaaaaa', '시청자 선물'), video('bbbbbbbbbbb', '댓글 이벤트', '', other)].join(',');
  const visits: string[] = [];
  let limited = true;
  h.ctx.readPage = youtubeGate(h.store, h.ctx.now, () => undefined, 0)(async (url) => {
    visits.push(url);
    if (url.includes('/results?')) return { kind: 'open', finalUrl: url, body: results };
    if (limited) return { kind: 'uncertain', finalUrl: url, limited: true };
    return { kind: 'open', finalUrl: url, body: `<feed>${entry('zzzzzzzzzzz', '재개 이벤트', '')}</feed>` };
  });
  await search(h.ctx);
  for (const row of h.store.byStatus('found')) h.store.transition(row.id, 'approved', '검수');
  await search(h.ctx);
  await search(h.ctx);
  assert.deepEqual(visits.filter((url) => url.includes('/feeds/')), [feed]);
  assert.equal(visits.length, 3);
  limited = false;
  h.advance(hours(6));
  await search(h.ctx);
  assert.deepEqual(visits.slice(-2), [feed, feed.replace(official, other)]);
  assert.deepEqual(h.store.byStatus('found').map((e) => e.title), ['재개 이벤트']);
});
