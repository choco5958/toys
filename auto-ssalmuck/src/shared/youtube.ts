import type { Store } from '../db/repository.ts';
import type { Probe } from './net.ts';
import { hours } from './time.ts';

const RESTING_UNTIL = 'youtube_resting_until';
const REST_HOURS = 6;
const GAP_MS = 5_000;
const HOSTS = /^((www|m)\.)?youtube\.com$|^youtu\.be$/;

export const isYoutube = (url: string): boolean => URL.canParse(url) && HOSTS.test(new URL(url).hostname);

export function watchUrl(input: string): string {
  const url = new URL(input);
  if (!HOSTS.test(url.hostname)) return input;
  const id = url.hostname === 'youtu.be' ? url.pathname.slice(1)
    : url.pathname === '/watch' ? url.searchParams.get('v')
    : /^\/(?:shorts|live|embed)\/([\w-]{11})\/?$/.exec(url.pathname)?.[1];
  return id && /^[\w-]{11}$/.test(id) ? `https://www.youtube.com/watch?v=${id}` : input;
}

export const youtubeResting = (store: Store, now: Date): boolean => (store.getMeta(RESTING_UNTIL) ?? '') > now.toISOString();

export function youtubeGate(store: Store, now: () => Date, onLimited: (message: string) => void, gapMs = GAP_MS): (read: Probe) => Probe {
  let turn: Promise<void> = Promise.resolve();
  return (read) => async (url) => {
    if (!isYoutube(url)) return read(url);
    const ready = turn;
    turn = ready.then(() => new Promise((done) => setTimeout(done, gapMs)));
    await ready;
    if (youtubeResting(store, now())) return { kind: 'uncertain', finalUrl: url };
    const page = await read(url);
    if (!('limited' in page) || !page.limited) return page;
    store.setMeta(RESTING_UNTIL, new Date(now().getTime() + hours(REST_HOURS)).toISOString());
    onLimited(`유튜브가 요청을 제한해 ${REST_HOURS}시간 쉼`);
    return page;
  };
}
