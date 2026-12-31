import type { DatabaseSync } from 'node:sqlite';

export type WinState = 'waiting' | 'notified' | 'given_up';

export interface WinCheck {
  event_id: string;
  state: WinState;
  announce_at: string | null;
  tries: number;
  next_at: string | null;
}

export class Wins {
  private readonly db: DatabaseSync;
  private readonly now: () => Date;

  constructor(db: DatabaseSync, now: () => Date) {
    this.db = db;
    this.now = now;
  }

  find(eventId: string): WinCheck | null {
    return (this.db.prepare('SELECT * FROM win_checks WHERE event_id = ?').get(eventId) as WinCheck | undefined) ?? null;
  }

  dueIds(): string[] {
    const rows = this.db
      .prepare(
        `SELECT e.id FROM events e LEFT JOIN win_checks w ON w.event_id = e.id
         WHERE e.status = 'applied' AND e.id NOT IN (SELECT event_id FROM survey_sites)
           AND (w.event_id IS NULL OR (w.state = 'waiting' AND w.next_at <= ?))
         ORDER BY w.next_at IS NULL, w.next_at, e.id`,
      )
      .all(this.now().toISOString()) as { id: string }[];
    return rows.map((r) => r.id);
  }

  save(check: WinCheck): void {
    this.db
      .prepare(
        `INSERT INTO win_checks (event_id, state, announce_at, tries, next_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(event_id) DO UPDATE SET state = excluded.state, announce_at = excluded.announce_at, tries = excluded.tries, next_at = excluded.next_at, updated_at = excluded.updated_at`,
      )
      .run(check.event_id, check.state, check.announce_at, check.tries, check.next_at, this.now().toISOString());
  }
}
