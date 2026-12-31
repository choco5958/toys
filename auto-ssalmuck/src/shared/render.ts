import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { extractFacts, isReadable } from '../verify/page.ts';
import { BROWSER_DATA, openBrowser, until, type Reach, type Tab } from './browser.ts';
import type { Probe } from './net.ts';
import { isYoutube } from './youtube.ts';

const NAVER_FORM = 'form.naver.com';
const SCRIPTED_FORMS = new Set(['walla.my', 'tally.so', 'form.typeform.com']);
const MAX_BROWSERS = 2;

export type Render = (url: string, reach: Reach) => Promise<string>;

export function reachToRender(url: string, body: string | undefined): Reach | null {
  const { protocol, hostname } = new URL(url);
  if (hostname === NAVER_FORM) return 'naver';
  if (protocol !== 'https:' || body === undefined || isYoutube(url)) return null;
  return SCRIPTED_FORMS.has(hostname) || !isReadable([extractFacts(url, body)]) ? 'web' : null;
}

export function limited(render: Render, max: number): Render {
  let running = 0;
  const waiting: (() => void)[] = [];
  return async (url, reach) => {
    if (running >= max) await new Promise<void>((resolve) => waiting.push(resolve));
    else running++;
    try {
      return await render(url, reach);
    } finally {
      const next = waiting.shift();
      if (next) next();
      else running--;
    }
  };
}

async function drawnPage(tab: Tab, url: string): Promise<string> {
  await tab.send('Page.navigate', { url });
  let last = '';
  await until(async () => {
    const text = await tab.evaluate("document.body ? document.body.innerText : ''").catch(() => '');
    const settled = text.length > 80 && text === last;
    last = text;
    return settled ? true : null;
  }, 15_000);
  return tab.evaluate('document.documentElement.outerHTML');
}

export function createRender(chromium: string): Render {
  return limited(async (url, reach) => {
    await mkdir(BROWSER_DATA, { recursive: true });
    const profile = await mkdtemp(join(BROWSER_DATA, 'ssalmuck-'));
    try {
      const browser = await openBrowser(chromium, profile, reach);
      try {
        return await drawnPage(browser.tab, url);
      } finally {
        await browser.close();
      }
    } finally {
      await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    }
  }, MAX_BROWSERS);
}

export function withRender(read: Probe, render: Render | null): Probe {
  return async (url) => {
    const page = await read(url);
    if (!render || !('finalUrl' in page)) return page;
    const reach = reachToRender(page.finalUrl, page.body);
    if (!reach) return page;
    try {
      return { ...page, body: await render(page.finalUrl, reach) };
    } catch {
      return page;
    }
  };
}
