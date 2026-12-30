import { reportProblem, type Context } from '../context.ts';
import { days, hours } from '../shared/time.ts';
import { watchUrl, youtubeResting } from '../shared/youtube.ts';
import { UNKNOWN } from '../types.ts';
import { textOf } from '../verify/page.ts';

const CHANNELS_PER_RUN = 4;
export const CHANNEL_ID = /^UC[\w-]{22}$/;
const VIDEO_URL = /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/;

type Channel = {
  channel_id: string;
  name: string;
  failures: number;
};

export function rememberYoutubeChannel(ctx: Context, videoUrl: string, channelId: string, name: string): void {
  if (!CHANNEL_ID.test(channelId) || !URL.canParse(videoUrl)) return;
  const url = watchUrl(videoUrl);
  if (!VIDEO_URL.test(url)) return;
  const { db } = ctx.store;
  db.prepare(`INSERT INTO youtube_channels (channel_id, name, created_at) VALUES (?, ?, ?)
    ON CONFLICT(channel_id) DO UPDATE SET name = excluded.name WHERE excluded.name <> ? AND excluded.name <> youtube_channels.name`)
    .run(channelId, name.trim().slice(0, 80) || UNKNOWN, ctx.now().toISOString(), UNKNOWN);
  db.prepare('INSERT OR IGNORE INTO youtube_channel_videos (url, channel_id) VALUES (?, ?)').run(url, channelId);
}

function nextChannels(ctx: Context): Channel[] {
  const before = (n: number): string => new Date(ctx.now().getTime() - hours(n)).toISOString();
  return ctx.store.db.prepare(`SELECT c.channel_id, c.name, c.failures FROM youtube_channels c
    WHERE (c.checked_at IS NULL OR c.checked_at <= CASE WHEN c.failures >= 3 THEN ? WHEN c.failures = 1 THEN ? ELSE ? END)
      AND EXISTS (SELECT 1 FROM youtube_channel_videos v JOIN events e ON e.canonical_url = v.url
        WHERE v.channel_id = c.channel_id AND e.status IN ('approved','publishing','queued','applied','won','lost'))
    ORDER BY COALESCE(c.checked_at, c.created_at), c.checked_at IS NOT NULL, c.channel_id LIMIT ?`)
    .all(before(24), before(1), before(6), CHANNELS_PER_RUN) as Channel[];
}

function field(xml: string, tag: string): string {
  const value = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, 'i').exec(xml)?.[1] ?? '';
  return textOf(value.replace(/<!\[CDATA\[|\]\]>/g, ''));
}

export async function* channelVideos(ctx: Context) {
  if (ctx.settings.searchesPerRun.youtube === 0 || youtubeResting(ctx.store, ctx.now())) return;
  for (const channel of nextChannels(ctx)) {
    const sourceUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${channel.channel_id}`;
    const page = await ctx.readPage(sourceUrl);
    if (youtubeResting(ctx.store, ctx.now())) return;
    const xml = page.kind === 'open' ? page.body ?? '' : '';
    const valid = xml && /^\s*(?:<\?xml[^>]*>\s*)?<feed\b/i.test(xml) && /<\/feed>\s*$/i.test(xml);
    const now = ctx.now();
    ctx.store.db.prepare('UPDATE youtube_channels SET checked_at = ?, failures = ? WHERE channel_id = ?')
      .run(now.toISOString(), valid ? 0 : channel.failures + 1, channel.channel_id);
    if (!valid) {
      const reason = 'reason' in page ? page.reason : page.trouble ?? 'Atom 피드 없음';
      if (channel.failures === 2) reportProblem(ctx, `${sourceUrl} 3회 연속 읽기 실패`, reason);
      else ctx.log(`${sourceUrl} 읽기 실패: ${reason}`);
      continue;
    }
    for (const [entry] of xml.matchAll(/<entry\b[^>]*>[\s\S]*?<\/entry>/gi)) {
      const id = field(entry, 'yt:videoId');
      const owner = field(entry, 'yt:channelId');
      if (!/^[\w-]{11}$/.test(id) || (owner && owner !== channel.channel_id)) continue;
      const published = Date.parse(field(entry, 'published'));
      if (!Number.isFinite(published) || published < now.getTime() - days(30) || published > now.getTime()) continue;
      yield {
        id, sourceUrl, title: field(entry, 'title') || field(entry, 'media:title'),
        summary: field(entry, 'media:description'), channel: field(entry, 'name') || channel.name,
      };
    }
  }
}
