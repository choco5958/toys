import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { Store } from '../src/db/repository.ts';

const HOLD_LOCK = `
const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync(process.argv[1]);
db.exec('BEGIN EXCLUSIVE; CREATE TABLE held (id INTEGER)');
process.stdout.write('held');
setTimeout(() => { db.exec('COMMIT'); db.close(); }, 500);
`;

test('다른 실행이 DB 를 잠그고 있으면 풀릴 때까지 기다려 연다', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ssalmuck-lock-'));
  const path = join(dir, 'events.db');
  const holder = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', '-e', HOLD_LOCK, path], { stdio: ['ignore', 'pipe', 'inherit'] });
  const exited = once(holder, 'exit');
  try {
    await once(holder.stdout, 'data');
    const store = new Store(path);
    store.setMeta('opened', 'yes');
    assert.equal(store.getMeta('opened'), 'yes');
    store.close();
  } finally {
    await exited;
    rmSync(dir, { recursive: true, force: true });
  }
});
