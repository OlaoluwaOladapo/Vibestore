#!/usr/bin/env node
/**
 * Generates the Expo app's icon assets procedurally so the repository does not
 * depend on binary design exports for placeholder branding.
 *
 * Replace these with final brand assets before store submission.
 * Usage: node scripts/generate-mobile-assets.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'apps/mobile/assets');
mkdirSync(outDir, { recursive: true });

const VIOLET = [0x57, 0x37, 0xe8];
const WHITE = [0xff, 0xff, 0xff];

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBytes = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBytes, data])), 0);
  return Buffer.concat([length, typeBytes, data, crc]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([signature, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  return Math.hypot(px - cx, py - cy);
}

/**
 * Draws the VibeStore mark: a geometric "V" with a small violet dot of
 * contrast, on either a transparent or violet field.
 */
function renderMark(size, { background, foreground, accent }) {
  const rgba = Buffer.alloc(size * size * 4);
  const s = size / 1024;
  const left = [292 * s, 318 * s];
  const bottom = [512 * s, 742 * s];
  const right = [732 * s, 318 * s];
  const stroke = 62 * s;
  const dotCenter = [752 * s, 706 * s];
  const dotRadius = 46 * s;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let [r, g, b, a] = background ?? [0, 0, 0, 0];
      if (foreground) {
        const d = Math.min(
          distanceToSegment(x, y, left[0], left[1], bottom[0], bottom[1]),
          distanceToSegment(x, y, bottom[0], bottom[1], right[0], right[1]),
        );
        if (d <= stroke) [r, g, b, a] = [...foreground, 255];
      }
      if (accent) {
        if (Math.hypot(x - dotCenter[0], y - dotCenter[1]) <= dotRadius) [r, g, b, a] = [...accent, 255];
      }
      const i = (y * size + x) * 4;
      rgba[i] = r;
      rgba[i + 1] = g;
      rgba[i + 2] = b;
      rgba[i + 3] = a;
    }
  }
  return encodePng(size, size, rgba);
}

const files = {
  'icon.png': renderMark(1024, { background: VIOLET, foreground: WHITE, accent: WHITE }),
  // Android adaptive foreground: transparent, mark inside the central safe zone.
  'adaptive-icon.png': renderMark(1024, { background: null, foreground: WHITE, accent: WHITE }),
  'splash-icon.png': renderMark(512, { background: null, foreground: VIOLET, accent: VIOLET }),
  'favicon.png': renderMark(64, { background: VIOLET, foreground: WHITE, accent: WHITE }),
};

for (const [name, buffer] of Object.entries(files)) {
  writeFileSync(resolve(outDir, name), buffer);
  console.log(`wrote apps/mobile/assets/${name} (${buffer.length} bytes)`);
}
