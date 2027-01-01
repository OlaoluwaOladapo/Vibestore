// Copies the Prisma-generated runtime next to the compiled output so that
// `dist/src/index.js` can resolve `../generated/client` in production builds.
import { cpSync, existsSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(root, 'generated');
const target = resolve(root, 'dist', 'generated');

if (!existsSync(source)) {
  console.error('[db] generated client not found — run `prisma generate` first.');
  process.exit(1);
}

rmSync(target, { recursive: true, force: true });
cpSync(source, target, { recursive: true });
console.log('[db] copied generated Prisma client into dist/generated');
