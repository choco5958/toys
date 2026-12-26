import type { Context } from '../context.ts';
import { isYoutube } from '../shared/youtube.ts';
import type { Candidate } from '../types.ts';
import { isEntryPlatform, isFormUrl, textOf } from '../verify/page.ts';
import { anchors, isNoise, sameSite } from './entries.ts';

const OFFICIAL_LABEL = /응모|참여|신청|공식|원문|원본|이벤트\s*페이지|바로\s*가기|자세히|enter|official|visit/i;
const AD_LABEL = /^\s*(?:광고|AD\b)/;
const URL_LABEL = /^https?:\/\//i;

export function titleOf(html: string, fallback: string): string {
  const heading = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1];
  const meta = /<meta\b[^>]*property=["']og:title["'][^>]*content=["']([^"']+)["']/i.exec(html)?.[1];
  const title = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1];
  return [heading, meta, title].map((t) => textOf(t ?? '')).find((t) => t.length >= 6) ?? fallback;
}

export function originalLink(html: string, pageUrl: string): string | null {
  const home = new URL(pageUrl);
  const outside = anchors(html, pageUrl).filter((a) => !sameSite(a.url, home) && !isNoise(a.url) && !AD_LABEL.test(a.text));
  const labelled = outside.filter((a) => OFFICIAL_LABEL.test(a.text));
  const target = outside.find((a) => isFormUrl(a.url))
    ?? outside.find((a) => isEntryPlatform(a.url))
    ?? labelled.find((a) => !isYoutube(a.url.href))
    ?? labelled[0]
    ?? outside.find((a) => URL_LABEL.test(a.text));
  return target?.url.href ?? null;
}

export async function followRelay(ctx: Context, candidate: Candidate): Promise<Candidate | null> {
  if (!URL.canParse(candidate.officialUrl)) return candidate;
  const url = new URL(candidate.officialUrl);
  const host = ctx.settings.relayHosts[url.hostname];
  if (!host) return candidate;
  url.hostname = host;
  const page = await ctx.readPage(url.href);
  if ('reason' in page) return null;
  if (!page.body) return candidate;
  const officialUrl = originalLink(page.body, page.finalUrl);
  return officialUrl ? { ...candidate, officialUrl, sourceUrl: url.href, title: titleOf(page.body, candidate.title) } : null;
}
