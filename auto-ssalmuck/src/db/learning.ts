import type { DatabaseSync, SQLInputValue } from 'node:sqlite';

export type FeedKind = 'aggregator' | 'official';
export type Origin = 'seed' | 'learned';

export interface Feed {
  url: string;
  name: string;
  kind: FeedKind;
  include: string | null;
  origin: Origin;
  status: 'active' | 'retired' | 'unusable';
  scans: number;
  empty_scans: number;
}

export interface Strategy {
  key: string;
  name: string;
  engine: 'codex' | 'claude';
  scope: string;
  origin: Origin;
  status: 'active' | 'retired';
  runs: number;
}

export const SEARCH_CHANNELS = ['naver_blog', 'youtube'] as const;
export type SearchChannel = (typeof SEARCH_CHANNELS)[number];

export interface Search {
  channel: SearchChannel;
  query: string;
}

export interface Yield {
  found: number;
  passed: number;
  applied: number;
}

export class Learning {
  private readonly db: DatabaseSync;
  private readonly now: () => Date;

  constructor(db: DatabaseSync, now: () => Date) {
    this.db = db;
    this.now = now;
  }

  private all<T>(sql: string, ...params: SQLInputValue[]): T[] {
    return this.db.prepare(sql).all(...params) as T[];
  }

  private run(sql: string, ...params: SQLInputValue[]): void {
    this.db.prepare(sql).run(...params);
  }

  addFeed(feed: Pick<Feed, 'url' | 'name' | 'kind' | 'include' | 'origin' | 'status'>): void {
    this.run(
      'INSERT OR IGNORE INTO feeds (url, name, kind, include, origin, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      feed.url, feed.name, feed.kind, feed.include, feed.origin, feed.status, this.now().toISOString(),
    );
  }

  feeds(): Feed[] {
    return this.all('SELECT * FROM feeds ORDER BY scanned_at IS NOT NULL, scanned_at, url');
  }

  activeFeeds(): Feed[] {
    return this.feeds().filter((f) => f.status === 'active');
  }

  recordScan(url: string, empty: boolean): void {
    this.run(
      'UPDATE feeds SET scans = scans + 1, empty_scans = CASE WHEN ? THEN empty_scans + 1 ELSE 0 END, scanned_at = ? WHERE url = ?',
      empty ? 1 : 0, this.now().toISOString(), url,
    );
  }

  retireFeed(url: string): void {
    this.run("UPDATE feeds SET status = 'retired' WHERE url = ?", url);
  }

  isSeen(url: string): boolean {
    return this.all('SELECT 1 FROM feed_items WHERE url = ?', url).length > 0;
  }

  markSeen(url: string, feedUrl: string, outcome: string): void {
    this.run('INSERT OR IGNORE INTO feed_items (url, feed_url, seen_at, outcome) VALUES (?, ?, ?, ?)', url, feedUrl, this.now().toISOString(), outcome);
  }

  droppedSince(since: Date): { outcome: string; n: number }[] {
    return this.all(
      "SELECT outcome, COUNT(*) AS n FROM feed_items WHERE outcome IS NOT NULL AND outcome <> 'candidate' AND seen_at >= ? GROUP BY outcome ORDER BY n DESC",
      since.toISOString(),
    );
  }

  addSearch(channel: SearchChannel, query: string, origin: Origin): void {
    this.run('INSERT OR IGNORE INTO searches (channel, query, origin, created_at) VALUES (?, ?, ?, ?)', channel, query, origin, this.now().toISOString());
  }

  searches(): Search[] {
    return this.all('SELECT channel, query FROM searches ORDER BY channel, query');
  }

  nextSearches(channel: SearchChannel, limit: number): Search[] {
    return this.all('SELECT channel, query FROM searches WHERE channel = ? ORDER BY run_at IS NOT NULL, run_at, rowid LIMIT ?', channel, limit);
  }

  markSearched(channel: SearchChannel, query: string): void {
    this.run('UPDATE searches SET runs = runs + 1, run_at = ? WHERE channel = ? AND query = ?', this.now().toISOString(), channel, query);
  }

  seenFrom(source: string, limit: number): string[] {
    return this.all<{ url: string }>('SELECT url FROM feed_items WHERE feed_url = ? ORDER BY seen_at DESC LIMIT ?', source, limit).map((r) => r.url);
  }

  addStrategy(strategy: Pick<Strategy, 'key' | 'name' | 'engine' | 'scope' | 'origin'>): void {
    this.run(
      "INSERT OR IGNORE INTO strategies (key, name, engine, scope, origin, status, created_at) VALUES (?, ?, ?, ?, ?, 'active', ?)",
      strategy.key, strategy.name, strategy.engine, strategy.scope, strategy.origin, this.now().toISOString(),
    );
  }

  activeStrategies(): Strategy[] {
    return this.all("SELECT * FROM strategies WHERE status = 'active' ORDER BY run_at IS NOT NULL, run_at, rowid");
  }

  pastOrganizers(): { organizer: string; url: string }[] {
    return this.all(
      `SELECT organizer, official_source AS url FROM events
       WHERE applied_at IS NOT NULL AND official_source IS NOT NULL
       AND julianday(applied_at) >= julianday(?, '-90 days') ORDER BY applied_at DESC`,
      this.now().toISOString(),
    );
  }

  productiveStrategies(): string[] {
    return this.all<{ source: string }>(
      `SELECT DISTINCT s.source FROM event_sources s
       JOIN events e ON e.id = s.event_id
       JOIN strategies a ON a.key = s.source
       WHERE e.applied_at IS NOT NULL AND julianday(e.applied_at) >= julianday(?, '-7 days')`,
      this.now().toISOString(),
    ).map((row) => row.source);
  }

  markRun(key: string): void {
    this.run('UPDATE strategies SET runs = runs + 1, run_at = ? WHERE key = ?', this.now().toISOString(), key);
  }

  undoRun(key: string): void {
    this.run('UPDATE strategies SET runs = MAX(0, runs - 1), run_at = NULL WHERE key = ?', key);
  }

  yieldOf(source: string): Yield {
    return this.all<Yield>(
      `SELECT COUNT(DISTINCT e.id) AS found,
        COUNT(DISTINCT CASE WHEN e.status IN ('approved','publishing','queued','applied','won','lost','failed','naver_wait') THEN e.id END) AS passed,
        COUNT(DISTINCT CASE WHEN e.status IN ('applied','won','lost') THEN e.id END) AS applied
      FROM event_sources s JOIN events e ON e.id = s.event_id WHERE s.source = ?`,
      source,
    )[0]!;
  }

  frequentSourceHosts(limit: number): { host: string; n: number }[] {
    const counts = new Map<string, number>();
    for (const { source_url } of this.all<{ source_url: string }>('SELECT source_url FROM event_sources')) {
      const host = new URL(source_url).hostname;
      counts.set(host, (counts.get(host) ?? 0) + 1);
    }
    return [...counts].map(([host, n]) => ({ host, n })).sort((a, b) => b.n - a.n).slice(0, limit);
  }

  rejectionReasons(limit: number): { reason: string; n: number }[] {
    const counts = new Map<string, number>();
    for (const { decision_reason } of this.all<{ decision_reason: string | null }>("SELECT decision_reason FROM events WHERE status = 'rejected'")) {
      const reason = (decision_reason ?? '').split(' / ')[0]!.slice(0, 40);
      if (reason) counts.set(reason, (counts.get(reason) ?? 0) + 1);
    }
    return [...counts].map(([reason, n]) => ({ reason, n })).sort((a, b) => b.n - a.n).slice(0, limit);
  }
}
