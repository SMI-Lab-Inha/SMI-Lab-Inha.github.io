// Self-hosts the site's typefaces so no third-party font request is made.
//
// Latin is Helvetica: macOS uses the system face directly, and everywhere else
// Arimo stands in — it is metrically compatible with Helvetica and Arial, so
// line breaks and measure stay identical across platforms.
//
// Korean is Pretendard, the modern Korean face used across contemporary Korean
// web design. The Korean edition sets its Latin in Pretendard too (director,
// 2026-12-03): Arial capitals inside a Korean sentence looked pasted in. So the
// subset carries the Latin the site uses as well as the Hangul.
//
// Google slices its Korean families into hundreds of unicode-range subsets (372
// for Noto Sans KR), and 128 Hangul characters still scatter across 27 of them,
// which came to 841 KB of mostly-unused glyphs. Pretendard is therefore
// downloaded whole and cut down here to exactly the characters the built site
// renders, which is a few kilobytes.
//
// Run `npm run build` first: this reads dist/ to learn which characters are used.
import fs from 'node:fs';
import path from 'node:path';
import subsetFont from 'subset-font';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36';

// The legacy CSS API returns whole, unsliced TTFs, which is what we want to cut
// down ourselves. The modern css2 API only serves pre-sliced subsets, and a
// single Greek alpha in "generalised-α" was enough to drag in three 95 KB Greek
// slices.
const LATIN_CSS = 'https://fonts.googleapis.com/css?family=Arimo:400,400i,500,700';
const LEGACY_UA = 'Mozilla/4.0';

const PRETENDARD =
  'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/packages/pretendard/dist/public/static';
const KO_WEIGHTS = [
  ['Regular', 400],
  ['SemiBold', 600],
  ['Bold', 700],
];

const OUT_DIR = 'public/fonts';
const DIST = 'dist';

/* ---- characters the built site renders --------------------------------- */

const stripTags = (html) =>
  html
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<[^>]+>/g, ' ');

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith('.html')) out.push(p);
  }
  return out;
}

if (!fs.existsSync(DIST)) {
  console.error('dist/ not found — run `npm run build` first.');
  process.exit(1);
}

const used = new Set();
for (const f of walk(DIST)) for (const ch of stripTags(fs.readFileSync(f, 'utf8'))) used.add(ch);
for (let c = 0x20; c <= 0x7e; c++) used.add(String.fromCodePoint(c));

const isCjk = (ch) => {
  const c = ch.codePointAt(0);
  return (
    (c >= 0x1100 && c <= 0x11ff) ||
    (c >= 0x3130 && c <= 0x318f) ||
    (c >= 0xac00 && c <= 0xd7af) ||
    (c >= 0x4e00 && c <= 0x9fff) ||
    (c >= 0x3000 && c <= 0x303f)
  );
};

const allChars = [...used].join('');
const koChars = [...used].filter(isCjk).join('');
console.log(`${used.size} characters used, ${koChars.length} of them Korean or Hanja`);

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const f of fs.readdirSync(OUT_DIR)) fs.unlinkSync(path.join(OUT_DIR, f));

let css = '';
let total = 0;
let n = 0;

/* ---- Latin: whole Arimo, subset locally -------------------------------- */

const latinCss = await (await fetch(LATIN_CSS, { headers: { 'User-Agent': LEGACY_UA } })).text();

for (const block of latinCss.split('@font-face').slice(1)) {
  const url = block.match(/url\((https:[^)]+\.ttf)\)/)?.[1];
  if (!url) continue;
  const style = block.match(/font-style:\s*(\w+)/)?.[1] ?? 'normal';
  const weight = block.match(/font-weight:\s*(\d+)/)?.[1] ?? '400';

  const src = Buffer.from(
    await (await fetch(url, { headers: { 'User-Agent': UA } })).arrayBuffer()
  );
  const out = await subsetFont(src, allChars, { targetFormat: 'woff2' });
  const name = `arimo-${weight}${style === 'italic' ? 'i' : ''}.woff2`;
  fs.writeFileSync(path.join(OUT_DIR, name), out);
  total += out.length;
  n++;
  console.log(
    `  Arimo ${weight}${style === 'italic' ? ' italic' : ''}: ${Math.round(src.length / 1024)} KB -> ${Math.round(out.length / 1024)} KB`
  );
  css += `@font-face{font-family:'Arimo';font-style:${style};font-weight:${weight};font-display:swap;src:url(/fonts/${name}) format('woff2');}\n`;
}

/* ---- Korean: Pretendard, subset locally -------------------------------- */

for (const [weightName, weight] of KO_WEIGHTS) {
  const src = Buffer.from(
    await (
      await fetch(`${PRETENDARD}/Pretendard-${weightName}.otf`, { headers: { 'User-Agent': UA } })
    ).arrayBuffer()
  );
  const out = await subsetFont(src, allChars, { targetFormat: 'woff2' });
  const name = `pretendard-${weight}.woff2`;
  fs.writeFileSync(path.join(OUT_DIR, name), out);
  total += out.length;
  console.log(
    `  Pretendard ${weightName}: ${Math.round(src.length / 1024)} KB -> ${Math.round(out.length / 1024)} KB`
  );
  css += `@font-face{font-family:'Pretendard';font-style:normal;font-weight:${weight};font-display:swap;src:url(/fonts/${name}) format('woff2');}\n`;
}

fs.writeFileSync(
  'src/styles/fonts.css',
  '/* Generated by scripts/fetch-fonts.mjs — self-hosted, subset to the characters the site uses. */\n' +
    css
);

// The Korean characters the subset covers. validate-build.mjs fails when a
// page renders one that is missing: the browser would otherwise draw that
// syllable alone in a system font, and a word would mix two typefaces of
// different size and weight — which is what the Korean edition did until
// this script was re-run for it in December 2026.
fs.writeFileSync('src/styles/fonts-ko-coverage.txt', [...koChars].sort().join('') + '\n');

console.log(`${fs.readdirSync(OUT_DIR).length} files, ${Math.round(total / 1024)} KB total`);
