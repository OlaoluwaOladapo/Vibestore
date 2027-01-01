#!/usr/bin/env node
/**
 * Local development database (Windows/macOS/Linux) without Docker.
 *
 *   node scripts/dev-db.mjs start   → initialise (first run) + start PostgreSQL on :55432
 *   node scripts/dev-db.mjs stop    → stop the running instance
 *   node scripts/dev-db.mjs status  → report whether the instance is running
 *
 * Data is stored in .data/pg (git-ignored). Production uses a managed
 * PostgreSQL instance configured through DATABASE_URL — see docker-compose.yml
 * for a containerised local alternative.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.join(root, '.data', 'pg');
const pidFile = path.join(dataDir, 'postmaster.pid');
const PORT = Number(process.env.DEV_DB_PORT ?? 55432);
const USER = 'postgres';
const PASSWORD = 'postgres';
const DATABASE = 'vibestore';

const command = process.argv[2] ?? 'start';

function isRunning() {
  if (!fs.existsSync(pidFile)) return false;
  const pid = Number(fs.readFileSync(pidFile, 'utf8').split('\n')[0]);
  if (!Number.isFinite(pid)) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

if (command === 'status') {
  console.log(isRunning() ? `PostgreSQL is running on port ${PORT} (data: ${dataDir}).` : 'PostgreSQL is not running.');
  process.exit(0);
}

if (command === 'stop') {
  if (!isRunning()) {
    console.log('PostgreSQL is not running.');
    process.exit(0);
  }
  const pid = Number(fs.readFileSync(pidFile, 'utf8').split('\n')[0]);
  try {
    if (process.platform === 'win32') {
      spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      process.kill(pid, 'SIGINT');
    }
    console.log(`Stopped PostgreSQL (pid ${pid}).`);
  } catch (error) {
    console.error(`Could not stop PostgreSQL: ${error.message}`);
    process.exit(1);
  }
  process.exit(0);
}

if (command !== 'start') {
  console.error(`Unknown command "${command}". Use start, stop or status.`);
  process.exit(1);
}

if (isRunning()) {
  console.log(`PostgreSQL is already running on port ${PORT}.`);
  process.exit(0);
}

const { default: EmbeddedPostgres } = await import('embedded-postgres');

fs.mkdirSync(dataDir, { recursive: true });
const needsInit = !fs.existsSync(path.join(dataDir, 'PG_VERSION'));

const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: USER,
  password: PASSWORD,
  port: PORT,
  persistent: true,
  autoRehydrateSymlinks: true,
  // Windows installs often default to a legacy single-byte locale; force UTF-8
  // so the catalogue can store naira amounts and editorial punctuation.
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
  onLog: (message) => {
    const text = String(message).trim();
    if (text && !/^LOG:/.test(text)) console.log(`[pg] ${text}`);
  },
  onError: (message) => {
    const text = String(message).trim();
    if (text) console.error(`[pg] ${text}`);
  },
});

if (needsInit) {
  console.log(`Initialising PostgreSQL cluster in ${dataDir}…`);
  await pg.initialise();
}
await pg.start();
console.log(`PostgreSQL listening on localhost:${PORT}`);

try {
  await pg.createDatabase(DATABASE);
  console.log(`Created database "${DATABASE}".`);
} catch {
  // Already exists — fine.
}

console.log('Press Ctrl+C to stop.');

let stopping = false;
async function shutdown() {
  if (stopping) return;
  stopping = true;
  console.log('\nStopping PostgreSQL…');
  try {
    await pg.stop();
  } catch {
    // ignore
  }
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
