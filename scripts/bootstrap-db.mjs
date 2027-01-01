#!/usr/bin/env node
/**
 * One-shot database bootstrap for local development:
 *   1. prisma generate
 *   2. prisma db push (creates / syncs schema)
 *   3. demo seed (idempotent)
 *
 * Usage: npm run bootstrap:db
 * Requires the database to be reachable at DATABASE_URL.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dbDir = path.join(root, 'packages', 'db');

// Load .env so Prisma picks up DATABASE_URL even when the shell hasn't exported it.
const envFile = path.join(root, '.env');
if (fs.existsSync(envFile)) {
  const lines = fs.readFileSync(envFile, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

const isWin = process.platform === 'win32';
function run(label, args) {
  console.log(`\n▶ ${label}`);
  const result = spawnSync(isWin ? 'cmd' : 'npx', isWin ? ['/c', 'npx', ...args] : args, {
    cwd: dbDir,
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL },
  });
  if (result.status !== 0) {
    console.error(`\n✖ ${label} failed (exit ${result.status}).`);
    process.exit(result.status ?? 1);
  }
}

run('prisma generate', ['prisma', 'generate']);
run('prisma db push', ['prisma', 'db', 'push', '--skip-generate']);
run('seed demo data', ['tsx', 'prisma/seed.ts']);
console.log('\n✔ Database ready.');
