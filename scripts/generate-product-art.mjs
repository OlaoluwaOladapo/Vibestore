// Generates VibeStore's original T-shirt design plates (vector tee mock-ups).
//
// Every graphic is hand-authored below (no third-party assets, no licensing
// obligations) and exists purely as demo catalogue art. Swap in final T-shirt
// photography or design files via Admin → Products → Media when available.
//
// Usage: node scripts/generate-product-art.mjs
import { mkdirSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(here, '..', 'apps', 'web', 'public', 'products');
mkdirSync(outDir, { recursive: true });

const INK = '#14110F';

/* --------------------------------- helpers -------------------------------- */

function star(cx, cy, r, fill, strokeWidth = 5) {
  const points = [];
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? r : r * 0.46;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    points.push(`${(cx + radius * Math.cos(angle)).toFixed(1)} ${(cy + radius * Math.sin(angle)).toFixed(1)}`);
  }
  return `<path d="M ${points.join(' L ')} Z" fill="${fill}" stroke="${INK}" stroke-width="${strokeWidth}" stroke-linejoin="round"/>`;
}

function sparkle(cx, cy, r, fill, strokeWidth = 4, rotate = 0) {
  return `<path transform="rotate(${rotate} ${cx} ${cy})" d="M ${cx} ${cy - r} Q ${cx + r * 0.16} ${cy - r * 0.16} ${cx + r} ${cy} Q ${cx + r * 0.16} ${cy + r * 0.16} ${cx} ${cy + r} Q ${cx - r * 0.16} ${cy + r * 0.16} ${cx - r} ${cy} Q ${cx - r * 0.16} ${cy - r * 0.16} ${cx} ${cy - r} Z" fill="${fill}" stroke="${INK}" stroke-width="${strokeWidth}" stroke-linejoin="round"/>`;
}

function dotGrid(x, y, cols, rows, gap, fill) {
  let out = '';
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      out += `<circle cx="${x + col * gap}" cy="${y + row * gap}" r="3.4" fill="${fill}"/>`;
    }
  }
  return out;
}

/* ------------------------------- tee shapes ------------------------------- */

function shirtDefs(c) {
  return `
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FBF9F6"/><stop offset="1" stop-color="#ECE6DC"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.34" cy="0.24" r="0.75">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.95"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="shirt" x1="0.06" y1="0" x2="0.94" y2="1">
      <stop offset="0" stop-color="${c.light}"/><stop offset="0.52" stop-color="${c.base}"/><stop offset="1" stop-color="${c.dark}"/>
    </linearGradient>
    <filter id="shadow" x="-40%" y="-130%" width="180%" height="360%"><feGaussianBlur stdDeviation="24"/></filter>`;
}

function collarClassic(dark, y = 292) {
  return `
    <path d="M 502 ${y} Q 600 ${y + 78} 698 ${y} Q 600 ${y + 44} 502 ${y} Z" fill="${dark}" opacity="0.72"/>
    <path d="M 492 ${y + 2} Q 600 ${y + 90} 708 ${y + 2}" fill="none" stroke="${INK}" stroke-opacity="0.32" stroke-width="20" stroke-linecap="round"/>
    <path d="M 500 ${y + 6} Q 600 ${y + 86} 700 ${y + 6}" fill="none" stroke="#FFFFFF" stroke-opacity="0.3" stroke-width="5" stroke-linecap="round"/>`;
}

const SHAPES = {
  classic: (c) => `
    <path d="M 502 292 Q 600 370 698 292 L 825 328 L 990 452 L 912 602 L 806 536 L 818 902 Q 600 952 382 902 L 394 536 L 288 602 L 210 452 L 375 328 Z" fill="url(#shirt)" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
    <path d="M 406 566 Q 432 600 460 612 M 794 566 Q 768 600 740 612" fill="none" stroke="${INK}" stroke-opacity="0.17" stroke-width="7" stroke-linecap="round"/>
    <path d="M 886 562 L 936 486 M 314 562 L 264 486" fill="none" stroke="${INK}" stroke-opacity="0.16" stroke-width="5" stroke-linecap="round"/>
    <path d="M 410 880 Q 600 926 790 880" fill="none" stroke="#FFFFFF" stroke-opacity="0.34" stroke-width="6" stroke-linecap="round"/>
    <path d="M 486 917 Q 600 934 714 917" fill="none" stroke="${INK}" stroke-opacity="0.25" stroke-width="4" stroke-dasharray="10 9"/>
    ${collarClassic(c.dark)}`,

  oversized: (c) => `
    <path d="M 492 286 Q 600 362 708 286 L 846 320 L 1012 520 L 928 690 L 824 608 L 834 902 Q 600 952 366 902 L 376 608 L 272 690 L 188 520 L 354 320 Z" fill="url(#shirt)" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
    <path d="M 394 628 Q 424 660 456 670 M 806 628 Q 776 660 744 670" fill="none" stroke="${INK}" stroke-opacity="0.17" stroke-width="7" stroke-linecap="round"/>
    <path d="M 986 542 L 922 676 M 214 542 L 278 676" fill="none" stroke="${INK}" stroke-opacity="0.18" stroke-width="5" stroke-linecap="round"/>
    <path d="M 396 882 Q 600 932 804 882" fill="none" stroke="#FFFFFF" stroke-opacity="0.34" stroke-width="6" stroke-linecap="round"/>
    <path d="M 474 917 Q 600 936 726 917" fill="none" stroke="${INK}" stroke-opacity="0.25" stroke-width="4" stroke-dasharray="10 9"/>
    ${collarClassic(c.dark, 286)}`,

  long: (c) => `
    <path d="M 504 292 Q 600 368 696 292 L 812 330 L 958 560 L 1002 816 L 920 850 L 840 646 L 804 536 L 816 902 Q 600 950 384 902 L 396 536 L 360 646 L 280 850 L 198 816 L 242 560 L 388 330 Z" fill="url(#shirt)" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
    <path d="M 410 566 Q 434 600 462 612 M 790 566 Q 766 600 738 612" fill="none" stroke="${INK}" stroke-opacity="0.17" stroke-width="7" stroke-linecap="round"/>
    <path d="M 988 794 L 930 824 M 212 794 L 270 824" fill="none" stroke="${INK}" stroke-opacity="0.3" stroke-width="5" stroke-linecap="round"/>
    <path d="M 892 790 L 818 612 M 308 790 L 382 612" fill="none" stroke="${INK}" stroke-opacity="0.12" stroke-width="6" stroke-linecap="round"/>
    <path d="M 414 882 Q 600 926 786 882" fill="none" stroke="#FFFFFF" stroke-opacity="0.34" stroke-width="6" stroke-linecap="round"/>
    <path d="M 486 916 Q 600 934 714 916" fill="none" stroke="${INK}" stroke-opacity="0.25" stroke-width="4" stroke-dasharray="10 9"/>
    ${collarClassic(c.dark)}`,

  cropped: (c) => `
    <path d="M 500 292 Q 600 366 700 292 L 828 326 L 990 450 L 912 596 L 812 530 L 824 786 Q 600 834 376 786 L 388 530 L 288 596 L 210 450 L 372 326 Z" fill="url(#shirt)" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
    <path d="M 402 560 Q 428 594 456 606 M 798 560 Q 772 594 744 606" fill="none" stroke="${INK}" stroke-opacity="0.17" stroke-width="7" stroke-linecap="round"/>
    <path d="M 886 556 L 936 480 M 314 556 L 264 480" fill="none" stroke="${INK}" stroke-opacity="0.16" stroke-width="5" stroke-linecap="round"/>
    <path d="M 404 768 Q 600 814 796 768" fill="none" stroke="#FFFFFF" stroke-opacity="0.34" stroke-width="6" stroke-linecap="round"/>
    <path d="M 476 802 Q 600 822 724 802" fill="none" stroke="${INK}" stroke-opacity="0.25" stroke-width="4" stroke-dasharray="10 9"/>
    ${collarClassic(c.dark)}`,
};

/* -------------------------------- designs --------------------------------- */

const DESIGNS = {
  'good-ideas-club': {
    label: 'Butter-yellow T-shirt with a violet Good Ideas Club typographic print',
    fit: 'classic',
    palette: { light: '#FBE497', base: '#F3CE5E', dark: '#DFB345' },
    blob: '#FFE9A8',
    accent: '#D7F26B',
    accent2: '#FF7A4D',
    deco: true,
    art: `
      <g transform="translate(600 436) rotate(-3)">
        <rect x="-166" y="-30" width="332" height="292" rx="36" fill="none" stroke="#2B1ADB" stroke-width="9" stroke-dasharray="18 12"/>
        <text x="0" y="42" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="92" letter-spacing="-3" fill="#2B1ADB">GOOD</text>
        <text x="-4" y="118" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="84" letter-spacing="-3" fill="#2B1ADB">IDEAS</text>
        <rect x="-102" y="144" width="204" height="58" rx="29" fill="${INK}"/>
        <text x="0" y="182" text-anchor="middle" font-family="'Courier New', monospace" font-weight="700" font-size="30" letter-spacing="10" fill="#FFF8EE">CLUB</text>
        <text x="0" y="236" text-anchor="middle" font-family="'Courier New', monospace" font-weight="700" font-size="15" letter-spacing="2" fill="${INK}">NO APPLICATION · JUST IDEAS</text>
        ${sparkle(126, -56, 24, '#D7F26B', 4, 8)}
        ${star(-142, -52, 20, '#FF7A4D', 4)}
      </g>`,
  },

  'soft-power': {
    label: 'Lilac T-shirt with an italic Soft Power serif print and coral daisy',
    fit: 'classic',
    palette: { light: '#EADFFF', base: '#D9C8FF', dark: '#BEA8F4' },
    blob: '#F3ECFF',
    accent: '#FF7A4D',
    accent2: '#D7F26B',
    deco: true,
    art: `
      <g transform="translate(600 436)">
        <g transform="translate(112 -26)">
          <g fill="#FF7A4D" stroke="${INK}" stroke-width="5">
            <ellipse cx="0" cy="-28" rx="15" ry="27"/>
            <ellipse cx="0" cy="-28" rx="15" ry="27" transform="rotate(72)"/>
            <ellipse cx="0" cy="-28" rx="15" ry="27" transform="rotate(144)"/>
            <ellipse cx="0" cy="-28" rx="15" ry="27" transform="rotate(216)"/>
            <ellipse cx="0" cy="-28" rx="15" ry="27" transform="rotate(288)"/>
          </g>
          <circle r="16" fill="#D7F26B" stroke="${INK}" stroke-width="5"/>
        </g>
        <text x="-12" y="48" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-weight="700" font-size="104" fill="${INK}">soft</text>
        <g transform="translate(-134 30)">
          <g fill="#5B2EFF" stroke="${INK}" stroke-width="4">
            <ellipse cx="0" cy="-16" rx="9" ry="16"/>
            <ellipse cx="0" cy="-16" rx="9" ry="16" transform="rotate(72)"/>
            <ellipse cx="0" cy="-16" rx="9" ry="16" transform="rotate(144)"/>
            <ellipse cx="0" cy="-16" rx="9" ry="16" transform="rotate(216)"/>
            <ellipse cx="0" cy="-16" rx="9" ry="16" transform="rotate(288)"/>
          </g>
          <circle r="9" fill="#FFF8EE" stroke="${INK}" stroke-width="4"/>
        </g>
        <text x="-4" y="140" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-weight="700" font-size="104" fill="${INK}">power</text>
        <path d="M -150 168 Q -75 188 0 168 T 150 168" fill="none" stroke="#FF7A4D" stroke-width="8" stroke-linecap="round"/>
        <rect x="-110" y="192" width="220" height="46" rx="23" fill="#5B2EFF" stroke="${INK}" stroke-width="4"/>
        <text x="0" y="222" text-anchor="middle" font-family="'Courier New', monospace" font-weight="700" font-size="18" letter-spacing="5" fill="#FFF8EE">SAY IT SOFTLY</text>
      </g>`,
  },

  'main-character': {
    label: 'Electric-violet oversized T-shirt with a cream and lime Main Character print',
    fit: 'oversized',
    palette: { light: '#8466FF', base: '#5B2EFF', dark: '#431EC9' },
    blob: '#FFD5C4',
    accent: '#D7F26B',
    accent2: '#FF7A4D',
    deco: true,
    art: `
      <g transform="translate(600 430)">
        ${sparkle(-164, -18, 34, '#D7F26B', 5)}
        ${sparkle(168, 44, 26, '#D7F26B', 5)}
        ${star(146, -50, 21, '#FF7A4D', 4)}
        ${star(-146, 66, 16, '#9ED8FF', 4)}
        <text x="0" y="62" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="122" letter-spacing="-6" fill="#FFF8EE" stroke="${INK}" stroke-width="4">MAIN</text>
        <text x="0" y="140" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="55" letter-spacing="1" fill="#D7F26B" stroke="${INK}" stroke-width="4">CHARACTER</text>
        <text x="0" y="204" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-weight="700" font-size="49" fill="#FFF8EE">energy, on purpose.</text>
        <path d="M -118 224 Q 0 244 118 224" fill="none" stroke="#D7F26B" stroke-width="6" stroke-linecap="round" stroke-dasharray="4 12"/>
      </g>`,
  },

  'studio-arc': {
    label: 'Ecru oversized T-shirt with a bold abstract arc print in violet, coral, lime and sky',
    fit: 'oversized',
    palette: { light: '#FAF3E7', base: '#F0E5D3', dark: '#D9CAB3' },
    blob: '#FFD5C4',
    accent: '#9ED8FF',
    accent2: '#5B2EFF',
    deco: true,
    art: `
      <g transform="translate(600 428)">
        <clipPath id="arcClip"><rect x="-176" y="-8" width="352" height="286" rx="30"/></clipPath>
        <rect x="-176" y="-8" width="352" height="286" rx="30" fill="${INK}"/>
        <g clip-path="url(#arcClip)">
          <circle cx="0" cy="278" r="252" fill="#5B2EFF"/>
          <circle cx="0" cy="278" r="198" fill="#FF7A4D"/>
          <circle cx="0" cy="278" r="144" fill="#D7F26B"/>
          <circle cx="0" cy="278" r="92" fill="#9ED8FF"/>
          <circle cx="0" cy="278" r="42" fill="#FFF8EE"/>
          ${dotGrid(-154, 12, 5, 4, 16, '#FFF8EE')}
          ${dotGrid(98, 12, 5, 4, 16, '#FFF8EE')}
          ${sparkle(126, 44, 20, '#FFF8EE', 4)}
        </g>
        <rect x="-176" y="-8" width="352" height="286" rx="30" fill="none" stroke="${INK}" stroke-width="10"/>
        <rect x="-176" y="290" width="130" height="36" rx="18" fill="${INK}"/>
        <text x="-111" y="315" text-anchor="middle" font-family="'Courier New', monospace" font-weight="700" font-size="16" letter-spacing="2" fill="#FFF8EE">STUDIO ARC</text>
        <text x="168" y="316" text-anchor="end" font-family="'Courier New', monospace" font-weight="700" font-size="17" letter-spacing="3" fill="${INK}">NO. 04</text>
      </g>`,
  },

  'slow-sunday': {
    label: 'Bone-white long-sleeve T-shirt with a coral setting sun and Slow Sunday print',
    fit: 'long',
    palette: { light: '#FCF7EE', base: '#F4EADB', dark: '#DFD0BA' },
    blob: '#CDEBFF',
    accent: '#FF7A4D',
    accent2: '#9ED8FF',
    deco: true,
    art: `
      <g transform="translate(600 430)">
        <text x="0" y="6" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-weight="700" font-size="76" fill="${INK}">Slow Sunday</text>
        <g stroke="${INK}" stroke-width="7" stroke-linecap="round">
          <path d="M 0 66 L 0 42"/>
          <path d="M -78 88 L -96 70"/>
          <path d="M 78 88 L 96 70"/>
          <path d="M -104 152 L -132 152"/>
          <path d="M 104 152 L 132 152"/>
        </g>
        <circle cx="0" cy="152" r="80" fill="#FF7A4D" stroke="${INK}" stroke-width="7"/>
        <path d="M -74 150 H 74 M -62 180 H 62 M -34 116 H 34" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
        <g transform="translate(-132 138)" fill="#9ED8FF" stroke="${INK}" stroke-width="6">
          <path d="M -48 18 a 22 22 0 0 1 8 -42 a 30 30 0 0 1 56 -10 a 22 22 0 0 1 30 36 a 18 18 0 0 1 -8 16 Z"/>
        </g>
        <g transform="translate(132 196) scale(0.8)" fill="#FFF8EE" stroke="${INK}" stroke-width="6">
          <path d="M -48 18 a 22 22 0 0 1 8 -42 a 30 30 0 0 1 56 -10 a 22 22 0 0 1 30 36 a 18 18 0 0 1 -8 16 Z"/>
        </g>
        <path d="M -136 244 Q -68 224 0 244 T 136 244" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
        <text x="0" y="284" text-anchor="middle" font-family="'Courier New', monospace" font-weight="700" font-size="16" letter-spacing="4" fill="${INK}">TAKE YOUR TIME</text>
      </g>`,
  },

  'night-shift': {
    label: 'Ink-black long-sleeve T-shirt with a lime crescent moon and Night Shift print',
    fit: 'long',
    palette: { light: '#383449', base: '#221F2C', dark: '#121018' },
    blob: '#CDEBFF',
    accent: '#D7F26B',
    accent2: '#9ED8FF',
    deco: true,
    art: `
      <g transform="translate(600 424)">
        <text x="0" y="2" text-anchor="middle" font-family="'Courier New', monospace" font-weight="700" font-size="17" letter-spacing="6" fill="#D7F26B">OPEN LATE</text>
        <text x="0" y="86" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="92" letter-spacing="2" fill="#FFF8EE">NIGHT</text>
        <text x="0" y="166" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="92" letter-spacing="2" fill="#D7F26B">SHIFT</text>
        <mask id="crescent" maskUnits="userSpaceOnUse" x="-120" y="170" width="240" height="140">
          <circle cx="-26" cy="238" r="52" fill="#FFFFFF"/>
          <circle cx="10" cy="216" r="46" fill="#000000"/>
        </mask>
        <rect x="-120" y="170" width="240" height="140" fill="#D7F26B" mask="url(#crescent)"/>
        ${sparkle(74, 214, 24, '#FFF8EE', 4)}
        ${sparkle(122, 250, 15, '#9ED8FF', 4)}
        ${star(-112, 216, 15, '#9ED8FF', 4)}
        ${star(-74, 186, 10, '#FF7A4D', 3)}
        <path d="M -140 286 Q 0 258 140 286" fill="none" stroke="#FFF8EE" stroke-opacity="0.45" stroke-width="4" stroke-linecap="round" stroke-dasharray="4 12"/>
      </g>`,
  },

  'pocket-sunshine': {
    label: 'Coral cropped T-shirt with a smiley sun peeking out of the chest pocket',
    fit: 'cropped',
    palette: { light: '#FF9B74', base: '#FF7A4D', dark: '#E45F35' },
    blob: '#FFE9A8',
    accent: '#FFE066',
    accent2: '#9ED8FF',
    deco: true,
    art: `
      <g transform="translate(600 438)">
        <text x="-8" y="18" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-weight="700" font-size="72" fill="${INK}">pocket</text>
        <text x="12" y="90" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-weight="700" font-size="72" fill="#FFF8EE" stroke="${INK}" stroke-width="3">sunshine</text>
        <g transform="translate(0 118)">
          <g stroke="${INK}" stroke-width="7" stroke-linecap="round">
            <path d="M -48 -34 L -64 -52"/>
            <path d="M -24 -46 L -30 -70"/>
            <path d="M 0 -50 L 0 -76"/>
            <path d="M 24 -46 L 30 -70"/>
            <path d="M 48 -34 L 64 -52"/>
          </g>
          <circle cx="0" cy="0" r="48" fill="#FFE066" stroke="${INK}" stroke-width="7"/>
          <circle cx="-15" cy="-6" r="5" fill="${INK}"/>
          <circle cx="15" cy="-6" r="5" fill="${INK}"/>
          <path d="M -17 14 Q 0 32 17 14" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>
          <circle cx="-29" cy="10" r="6" fill="#FF7A4D" opacity="0.75"/>
          <circle cx="29" cy="10" r="6" fill="#FF7A4D" opacity="0.75"/>
          <path d="M -76 6 L 76 6 L 76 78 Q 76 114 38 114 L -38 114 Q -76 114 -76 78 Z" fill="#E85F34" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
          <path d="M -76 26 L 76 26" stroke="${INK}" stroke-width="5" stroke-dasharray="10 8" opacity="0.55"/>
        </g>
        <text x="0" y="262" text-anchor="middle" font-family="'Courier New', monospace" font-weight="700" font-size="15" letter-spacing="3" fill="${INK}">POCKET-SIZED GOOD MOOD</text>
      </g>`,
  },

  'offline-club': {
    label: 'Sky-blue cropped T-shirt with an Offline Club cloud and bold typographic print',
    fit: 'cropped',
    palette: { light: '#C4E8FF', base: '#9ED8FF', dark: '#79C0F2' },
    blob: '#FFE9A8',
    accent: '#5B2EFF',
    accent2: '#FF7A4D',
    deco: true,
    art: `
      <g transform="translate(600 432)">
        <g transform="translate(0 -14)" fill="#FFF8EE" stroke="${INK}" stroke-width="7" stroke-linejoin="round">
          <path d="M -82 24 a 34 34 0 0 1 14 -62 a 46 46 0 0 1 84 -18 a 34 34 0 0 1 48 54 a 28 28 0 0 1 -8 26 Z"/>
        </g>
        <text x="0" y="92" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="66" letter-spacing="-2" fill="${INK}">OFFLINE</text>
        <rect x="-104" y="110" width="208" height="58" rx="29" fill="#5B2EFF" stroke="${INK}" stroke-width="6"/>
        <text x="2" y="148" text-anchor="middle" font-family="'Courier New', monospace" font-weight="700" font-size="27" letter-spacing="9" fill="#FFF8EE">CLUB</text>
        <text x="0" y="208" text-anchor="middle" font-family="'Courier New', monospace" font-weight="700" font-size="15" letter-spacing="3" fill="${INK}">OUTSIDE IS OPTIONAL</text>
        ${sparkle(124, 0, 18, '#FF7A4D', 4)}
      </g>`,
  },

  'after-hours': {
    label: 'Deep-plum T-shirt with an After Hours city skyline moon print',
    fit: 'classic',
    palette: { light: '#41337C', base: '#2B2158', dark: '#1A143C' },
    blob: '#CDEBFF',
    accent: '#9ED8FF',
    accent2: '#FF7A4D',
    deco: true,
    art: `
      <g transform="translate(600 428)">
        <clipPath id="moonClip"><circle cx="0" cy="52" r="68"/></clipPath>
        <circle cx="0" cy="52" r="68" fill="#9ED8FF" stroke="${INK}" stroke-width="7"/>
        <g clip-path="url(#moonClip)">
          <g fill="${INK}">
            <rect x="-76" y="86" width="26" height="48"/>
            <rect x="-46" y="64" width="24" height="70"/>
            <rect x="-18" y="92" width="30" height="42"/>
            <rect x="16" y="72" width="24" height="62"/>
            <rect x="44" y="88" width="30" height="46"/>
          </g>
          <g fill="#FFE066">
            <rect x="-40" y="72" width="5" height="5"/><rect x="-31" y="84" width="5" height="5"/><rect x="-40" y="94" width="5" height="5"/>
            <rect x="22" y="80" width="5" height="5"/><rect x="30" y="94" width="5" height="5"/><rect x="22" y="106" width="5" height="5"/>
            <rect x="-8" y="100" width="5" height="5"/><rect x="52" y="96" width="5" height="5"/>
          </g>
        </g>
        ${star(-112, 28, 17, '#FF7A4D', 4)}
        ${star(112, 74, 13, '#FFE066', 4)}
        ${sparkle(122, 20, 15, '#FFF8EE', 4)}
        ${sparkle(-122, 86, 13, '#FFF8EE', 4)}
        <text x="0" y="190" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="66" letter-spacing="1" fill="#FFF8EE">AFTER</text>
        <text x="0" y="252" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="66" letter-spacing="1" fill="#FF7A4D">HOURS</text>
      </g>`,
  },

  'tiny-details': {
    label: 'Soft-pink T-shirt with a smiling daisy and a tiny details serif print',
    fit: 'classic',
    palette: { light: '#FFE2EC', base: '#FFC9DC', dark: '#F0A6C0' },
    blob: '#D7F26B',
    accent: '#5B2EFF',
    accent2: '#D7F26B',
    deco: true,
    art: `
      <g transform="translate(600 432)">
        <text x="0" y="4" text-anchor="middle" font-family="'Courier New', monospace" font-weight="700" font-size="18" letter-spacing="6" fill="${INK}">LOOK CLOSER</text>
        <g transform="translate(0 96)">
          <g fill="#FFF8EE" stroke="${INK}" stroke-width="5">
            <ellipse cx="0" cy="-42" rx="17" ry="32"/>
            <ellipse cx="0" cy="-42" rx="17" ry="32" transform="rotate(45)"/>
            <ellipse cx="0" cy="-42" rx="17" ry="32" transform="rotate(90)"/>
            <ellipse cx="0" cy="-42" rx="17" ry="32" transform="rotate(135)"/>
            <ellipse cx="0" cy="-42" rx="17" ry="32" transform="rotate(180)"/>
            <ellipse cx="0" cy="-42" rx="17" ry="32" transform="rotate(225)"/>
            <ellipse cx="0" cy="-42" rx="17" ry="32" transform="rotate(270)"/>
            <ellipse cx="0" cy="-42" rx="17" ry="32" transform="rotate(315)"/>
          </g>
          <circle r="32" fill="#D7F26B" stroke="${INK}" stroke-width="6"/>
          <circle cx="-10" cy="-4" r="4.5" fill="${INK}"/>
          <circle cx="10" cy="-4" r="4.5" fill="${INK}"/>
          <path d="M -11 10 Q 0 22 11 10" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
        </g>
        <text x="0" y="192" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-weight="700" font-size="64" fill="${INK}">tiny details</text>
        <text x="0" y="236" text-anchor="middle" font-family="'Courier New', monospace" font-weight="700" font-size="15" letter-spacing="3" fill="#5B2EFF">WORTH A SECOND LOOK</text>
        ${sparkle(132, -10, 18, '#5B2EFF', 4)}
        ${star(-138, 178, 14, '#5B2EFF', 4)}
      </g>`,
  },
};

const SHADOW_Y = { classic: 992, oversized: 992, long: 986, cropped: 876 };

function plate(slug, design) {
  const colors = design.palette;
  const isDarkShirt = slug === 'night-shift' || slug === 'after-hours';
  const deco = design.deco
    ? `
  <g>
    ${sparkle(178, 238, 30, design.accent, 5, -8)}
    ${star(1032, 282, 30, design.accent2, 5)}
    <circle cx="1036" cy="852" r="15" fill="${design.accent}" stroke="${INK}" stroke-width="5"/>
    <circle cx="164" cy="826" r="10" fill="${design.accent2}" stroke="${INK}" stroke-width="4"/>
  </g>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1200" width="1200" height="1200" role="img" aria-label="${design.label}">
  <defs>${shirtDefs(colors)}</defs>
  <rect width="1200" height="1200" fill="url(#bg)"/>
  <rect width="1200" height="1200" fill="url(#glow)"/>
  <circle cx="600" cy="${design.fit === 'cropped' ? 566 : 604}" r="${design.fit === 'long' || design.fit === 'oversized' ? 392 : 360}" fill="${design.blob}" opacity="0.6"/>
  <ellipse cx="600" cy="${SHADOW_Y[design.fit]}" rx="${design.fit === 'cropped' ? 288 : 320}" ry="30" fill="#2A2118" opacity="0.16" filter="url(#shadow)"/>
  ${deco}
  <g>
    ${SHAPES[design.fit](colors)}
    ${design.art}
  </g>
  ${isDarkShirt ? '<rect x="0" y="0" width="1200" height="1200" fill="none"/>' : ''}
</svg>
`;
}

let written = 0;
for (const [slug, design] of Object.entries(DESIGNS)) {
  writeFileSync(resolve(outDir, `${slug}.svg`), plate(slug, design), 'utf8');
  written += 1;
}

// Remove previously generated demo plates that are no longer part of the catalogue.
const keep = new Set([...Object.keys(DESIGNS).map((slug) => `${slug}.svg`), 'placeholder.svg', 'placeholder-product.svg']);
let removed = 0;
for (const file of readdirSync(outDir)) {
  if (!file.endsWith('.svg')) continue;
  if (keep.has(file)) continue;
  unlinkSync(resolve(outDir, file));
  removed += 1;
}

console.log(`[art] wrote ${written} T-shirt design plates to ${outDir}${removed ? ` (removed ${removed} old plates)` : ''}`);
