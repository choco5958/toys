import { UNKNOWN, type Candidate } from '../types.ts';
import { attribute, textOf } from '../verify/page.ts';
import type { Entry } from './entries.ts';

export type EventhouseDetails = Pick<Candidate, 'title' | 'organizer' | 'prize' | 'winnerCount'> & {
  videoUrl: string | null;
  closing: string;
};

export const isEventhouseList = (url: URL): boolean =>
  url.protocol === 'https:' && /^(www\.)?eventhouse\.kr$/.test(url.host) && url.pathname.startsWith('/sites/');

const ACTION = /^(?:(?:https:\/\/(?:www\.)?eventhouse\.kr)?\/sites\/|\.\/)?(?:catalog\.php\?no=(\d+)|fgo\.php\?fnum=(\d+)-[\da-f]+&go=([24]))$/i;
const ROW = /(?=<div\b[^>]*\bclass\s*=\s*["'][^"']*\blist_row\b[^"']*["'])/gi;
const OPTIONAL_STEP = /선택\s*(?:조건|사항)|(?:추가\s*기회|확률\s*(?:상승|UP))|필수\s*아님/i;
const INELIGIBLE = /구매\s*(?:인증|필수)|영수증\s*(?:인증|첨부|제출)|게임\s*플레이|(?:공유|친구\s*초대|소문내기)\s*필수/;

function rowLinks(row: string, no: string) {
  let title = '';
  let apply = false;
  let form = false;
  for (const [tag] of row.matchAll(/<a\b[^>]*>/gi)) {
    const link = ACTION.exec(attribute(tag, 'href'));
    if (!link) continue;
    if (link[1] === no && (attribute(tag, 'data-event-no') || no) === no) title ||= attribute(tag, 'data-event-title');
    if (link[2] !== no || (attribute(tag, 'data-eh-fgo-no') || no) !== no) continue;
    if (link[3] === '2') apply = true;
    if (link[3] === '4') form = true;
  }
  return { title, apply, form };
}

function eventhouseEntry(row: string, no: string): Entry | null {
  if (/\bdata-closed=["']1["']/i.test(row)) return null;
  const { title, apply, form } = rowLinks(row, no);
  if (!title || (!apply && !form)) return null;
  const organizer = textOf(/<span\b[^>]*class=["']eh-company-name-text["'][^>]*>([\s\S]*?)<\/span>/i.exec(row)?.[1] ?? '')
    || /^\[([^\]]+)\]/.exec(title)?.[1] || UNKNOWN;
  const gifts = [...row.matchAll(/<span\b[^>]*class=["']eh-gift-name["'][^>]*>([\s\S]*?)<\/span>/gi)].map((m) => textOf(m[1]!));
  const prize = gifts.join(', ') || textOf(/<div\b[^>]*class=["']list_gift["'][^>]*>([^<]*)/i.exec(row)?.[1] ?? '') || UNKNOWN;
  const winners = /<div\b[^>]*class=["']eh-test-winners["'][^>]*>[\s\S]*?<strong>\s*([\d,]+)명<\/strong>/i.exec(row)?.[1];
  const winnerCount = Number(winners?.replaceAll(',', '')) || null;
  const date = /class=["']eh-list-deadline-digits["'][^>]*>\s*(\d{1,2}\/\d{1,2})/i.exec(row)?.[1];
  const closing = date ? `[${date} 마감]` : '';
  const platform = textOf(/<a\b[^>]*class=["']eh-summary-platform["'][^>]*>([^<]*)/i.exec(row)?.[1] ?? '');
  const video = /<div\b[^>]*class=["']eh-detail-youtube["'][^>]*>\s*(?:<div\b[^>]*>\s*)?<button\b[^>]*\bdata-video=["']([\w-]{11})["']/i.exec(row)?.[1];
  const videoUrl = video ? `https://www.youtube.com/watch?v=${video}` : null;
  const methods = /<ol\b[^>]*class=["']eh-method-steps["'][^>]*>([\s\S]*?)<\/ol>/i.exec(row)?.[1] ?? '';
  const steps = [...methods.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => textOf(m[1]!).replace(/\s*\(\s*Link\s*\)/gi, ''));
  const required = steps.filter((step) => !OPTIONAL_STEP.test(step)).join(' / ');
  if (INELIGIBLE.test(required) && !/선택|또는|택\s*1/.test(required)) return null;
  const channel = form && !/댓글|좋아요|태그|공유|팔로우/.test(required) ? '' : platform;
  const text = [closing, title, channel, required, `경품: ${prize}`].filter(Boolean).join(' ');
  const description = [title, platform, form && '폼 안내', ...steps].filter(Boolean).join(' / ');
  return {
    url: `https://www.eventhouse.kr/sites/catalog.php?no=${no}`, text, direct: false,
    eventhouse: { title: description, organizer, prize, winnerCount, videoUrl, closing },
  };
}

export function eventhouseEntries(html: string): Entry[] {
  const found = new Map<string, Entry>();
  const visible = html.replace(/<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1>/gi, ' ');
  for (const row of visible.split(ROW)) {
    const tag = /^<div\b[^>]*>/i.exec(row)?.[0];
    if (!tag) continue;
    const no = attribute(tag, 'data-eh-inline-no');
    if (!/^\d+$/.test(no) || found.has(no)) continue;
    const entry = eventhouseEntry(row, no);
    if (entry) found.set(no, entry);
  }
  return [...found.values()];
}
