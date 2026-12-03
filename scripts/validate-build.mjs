import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('dist');
const files = [];

function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(file);
    else files.push(file);
  }
}

walk(root);

// Search-engine ownership tokens are named .html but are not pages: Google's is
// a single line of text, and the file must be served verbatim or verification
// breaks. Excluded from the page checks rather than made to satisfy them.
const VERIFICATION = /(^google[0-9a-f]+\.html$|^naver[0-9a-f]+\.html$|^BingSiteAuth\.xml$)/i;
const isVerificationToken = (file) => VERIFICATION.test(path.basename(file));

const htmlFiles = files.filter((file) => file.endsWith('.html') && !isVerificationToken(file));
const assets = new Set(files.map((file) => `/${path.relative(root, file).replaceAll('\\', '/')}`));
const routes = new Set(
  htmlFiles.map((file) => {
    const relative = path.relative(root, file).replaceAll('\\', '/');
    if (relative === 'index.html') return '/';
    if (relative.endsWith('/index.html')) return `/${relative.replace(/index\.html$/, '')}`;
    return `/${relative}`;
  }),
);

const failures = [];
const descriptions = new Map();

function fail(file, message) {
  failures.push(`${path.relative(process.cwd(), file)}: ${message}`);
}

function decodeHtmlAttribute(value) {
  return value
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code) => String.fromCodePoint(Number.parseInt(code, 16)))
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
}

function parseCssVariables(block) {
  return new Map(
    [...block.matchAll(/--([\w-]+):\s*(#[\da-f]{6})\s*;/gi)].map((match) => [
      match[1],
      match[2],
    ]),
  );
}

function relativeLuminance(hex) {
  const channels = hex
    .slice(1)
    .match(/../g)
    .map((value) => Number.parseInt(value, 16) / 255)
    .map((value) =>
      value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
    );
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(foreground, background) {
  const luminances = [relativeLuminance(foreground), relativeLuminance(background)].sort(
    (a, b) => b - a,
  );
  return (luminances[0] + 0.05) / (luminances[1] + 0.05);
}

const globalCssFile = path.resolve('src/styles/global.css');
const globalCss = fs.readFileSync(globalCssFile, 'utf8');
for (const explicitTheme of ['light', 'dark']) {
  if (!globalCss.includes(`:root[data-theme='${explicitTheme}']`)) {
    fail(globalCssFile, `missing explicit ${explicitTheme} theme override`);
  }
}
/**
 * Print redefines the same custom properties for paper, which is a third
 * `:root` block but not a third colour theme. It is removed before the
 * light/dark pair is checked, so that check stays exactly as strict.
 */
function stripAtRule(css, prelude) {
  const start = css.indexOf(prelude);
  if (start === -1) return css;
  let depth = 0;
  for (let i = css.indexOf('{', start); i < css.length; i += 1) {
    if (css[i] === '{') depth += 1;
    else if (css[i] === '}') {
      depth -= 1;
      if (depth === 0) return css.slice(0, start) + css.slice(i + 1);
    }
  }
  return css.slice(0, start);
}

const themeCss = stripAtRule(globalCss, '@media print');
const themeBlocks = [...themeCss.matchAll(/:root\s*{([^}]+)}/g)].map((match) =>
  parseCssVariables(match[1]),
);
if (themeBlocks.length !== 2) {
  fail(globalCssFile, `expected light and dark theme variable blocks, found ${themeBlocks.length}`);
} else {
  const [lightTheme, darkTheme] = themeBlocks;
  const contrastChecks = [
    ['light faint text', lightTheme.get('c-text-faint'), lightTheme.get('c-bg')],
    ['dark faint text', darkTheme.get('c-text-faint'), darkTheme.get('c-bg')],
    ['dark primary controls', darkTheme.get('c-navy-deep'), darkTheme.get('c-accent')],
    ['dark hovered controls', darkTheme.get('c-navy-deep'), darkTheme.get('c-accent-hover')],
  ];
  for (const [label, foreground, background] of contrastChecks) {
    if (!foreground || !background) {
      fail(globalCssFile, `could not resolve colours for ${label}`);
      continue;
    }
    const ratio = contrastRatio(foreground, background);
    if (ratio < 4.5) {
      fail(globalCssFile, `${label} contrast is ${ratio.toFixed(2)}:1; expected at least 4.5:1`);
    }
  }
}

for (const file of htmlFiles) {
  const html = fs.readFileSync(file, 'utf8');
  const noindex = /<meta name="robots" content="noindex, nofollow">/.test(html);
  const h1Count = (html.match(/<h1\b/g) ?? []).length;
  if (h1Count !== 1) fail(file, `expected one h1, found ${h1Count}`);
  const headingLevels = [...html.matchAll(/<h([1-6])\b/g)].map((match) => Number(match[1]));
  for (let index = 1; index < headingLevels.length; index += 1) {
    if (headingLevels[index] > headingLevels[index - 1] + 1) {
      fail(
        file,
        `heading level skips from h${headingLevels[index - 1]} to h${headingLevels[index]}`,
      );
    }
  }
  // Two editions: British English at the root, Korean under /ko/.
  const korean = path.relative(root, file).split(path.sep)[0] === 'ko';
  if (korean) {
    if (!/<html lang="ko">/.test(html)) fail(file, 'Korean edition page must declare lang="ko"');
    if (!/<meta property="og:locale" content="ko_KR">/.test(html)) fail(file, 'Korean edition Open Graph locale must be ko_KR');
  } else {
    if (!/<html lang="en-GB">/.test(html)) fail(file, 'document language must be British English');
    if (!/<meta property="og:locale" content="en_GB">/.test(html)) {
      fail(file, 'Open Graph locale must be British English');
    }
  }
  // Every indexable page names its counterpart in the other edition.
  if (!noindex) {
    for (const lang of ['en-GB', 'ko', 'x-default']) {
      if (!html.includes(`<link rel="alternate" hreflang="${lang}"`)) fail(file, `missing hreflang ${lang}`);
    }
  }
  if (/TODO\(user\)|TODO:|TODO\b/.test(html)) fail(file, 'contains a public TODO marker');

  const rawDescription = html.match(/<meta name="description" content="([^"]*)">/)?.[1];
  const description = rawDescription ? decodeHtmlAttribute(rawDescription) : undefined;
  if (!description) fail(file, 'missing meta description');
  else {
    // Hangul carries more per character, so the Korean edition's range is shorter.
    const [min, max] = korean ? [40, 120] : [50, 165];
    if (description.length < min || description.length > max) {
      fail(file, `meta description length is ${description.length}; expected ${min}–${max}`);
    }
    const previous = descriptions.get(description);
    if (previous && !file.endsWith('404.html')) fail(file, `duplicates meta description from ${previous}`);
    descriptions.set(description, path.relative(root, file));
  }

  const canonicalCount = (html.match(/<link rel="canonical"/g) ?? []).length;
  if (noindex && canonicalCount !== 0) fail(file, 'noindex page must not emit a canonical URL');
  if (!noindex && canonicalCount !== 1) fail(file, `expected one canonical URL, found ${canonicalCount}`);

  for (const match of html.matchAll(/<img\b[^>]*>/g)) {
    if (!/\balt="[^"]*"/.test(match[0])) fail(file, `image is missing alt: ${match[0].slice(0, 100)}`);
    if (!/\bwidth="\d+"/.test(match[0]) || !/\bheight="\d+"/.test(match[0])) {
      fail(file, `image is missing intrinsic dimensions: ${match[0].slice(0, 100)}`);
    }
  }

  const currentCount = (html.match(/aria-current="page"/g) ?? []).length;
  if (currentCount > 1) fail(file, `multiple links claim aria-current=page (${currentCount})`);

  const themeControlCount = (html.match(/id="theme-select"/g) ?? []).length;
  if (themeControlCount !== 1) {
    fail(file, `expected one colour-theme control, found ${themeControlCount}`);
  }
  for (const theme of ['system', 'light', 'dark']) {
    if (!new RegExp(`<option\\b[^>]*value="${theme}"`).test(html)) {
      fail(file, `colour-theme control is missing the ${theme} option`);
    }
  }
  if (!html.includes("localStorage.getItem('smi-theme')")) {
    fail(file, 'missing early theme-preference restoration');
  }

  if (/(?:[A-Za-z\p{Script=Hangul}]|:)<a\b[^>]*href="mailto:/u.test(html)) {
    fail(file, 'email link is missing whitespace before it');
  }
  // A Korean particle attaches directly to the address it follows (…@inha.ac.kr로).
  const afterEmail = korean
    ? /<a\b[^>]*href="mailto:[^"]*"[^>]*>[^<]*<\/a>[A-Za-z]/u
    : /<a\b[^>]*href="mailto:[^"]*"[^>]*>[^<]*<\/a>[A-Za-z\p{Script=Hangul}]/u;
  if (afterEmail.test(html)) {
    fail(file, 'email link is missing whitespace after it');
  }

  for (const match of html.matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    try {
      JSON.parse(match[1]);
    } catch (error) {
      fail(file, `invalid JSON-LD: ${error.message}`);
    }
  }

  for (const match of html.matchAll(/href="(\/[^"]*)"/g)) {
    const href = match[1];
    if (href.startsWith('//')) continue;
    const clean = href.split(/[?#]/)[0];
    if (!clean || clean === '/') continue;
    const route = clean.endsWith('/') ? clean : `${clean}/`;
    if (!routes.has(clean) && !routes.has(route) && !assets.has(clean)) {
      fail(file, `broken internal link: ${href}`);
    }
  }
}

/* --------------------------------------------------------------------------
   Lab-authored prose: British spelling and the banned phrases.

   CLAUDE.md documents both as greps to run by hand, which means they run only
   when someone remembers. They are checked here instead.

   Scope is deliberately narrow. Only fields the lab actually writes are read;
   publication titles, official project titles and award names are transcribed
   verbatim and keep their original spelling, because altering a citation
   falsifies it. Listing the prose fields explicitly is what keeps "localized
   necking" in a paper title from failing the build.
   -------------------------------------------------------------------------- */

const PROSE_FIELDS = {
  'site.json': ['shortDescription'],
  'director.json': ['bio'],
  'research-areas.json': [
    'title',
    'summary',
    'short',
    'keywords',
    'topics',
    'methods',
    'lineage',
    'emerging',
    'figureCaption',
  ],
  'software.json': ['description'],
  'projects.json': ['summary'],
  'news.json': ['body'],
  'teaching.json': ['description'],
  'recruitment.json': ['summary'],
  'links.json': ['note'],
};

// -ise/-isation and the handful of spellings that differ without a suffix.
// The {3,} bound matters: a shorter one matches "size" inside "font-size".
const AMERICAN = /\b\w{3,}(iz|yz)(e|ed|es|ing|ation|ations)\b|\bbehavior\b|\bmodeling\b|\bdefense\b|\baluminum\b|\bcenter\b/i;

const BANNED = [
  'cutting-edge', 'cutting edge', 'next-generation', 'next generation',
  'state-of-the-art', 'AI-driven', 'real-world impact', 'seamless workflow',
  'comprehensive toolset', 'game-chang', 'revolutionar', 'leverage',
  // The same register in the Korean edition.
  '최첨단', '혁신적', '차세대', '획기적', '세계 최고', '선도적',
];

function proseStrings(value, keys) {
  const out = [];
  const visit = (node) => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (node && typeof node === 'object') {
      for (const [key, child] of Object.entries(node)) {
        if (keys.includes(key)) {
          if (typeof child === 'string') out.push(child);
          else if (Array.isArray(child)) out.push(...child.filter((c) => typeof c === 'string'));
        } else visit(child);
      }
    }
  };
  visit(value);
  return out;
}

const dataDir = path.resolve('src/data');
for (const [fileName, keys] of Object.entries(PROSE_FIELDS)) {
  const file = path.join(dataDir, fileName);
  if (!fs.existsSync(file)) continue;
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    fail(file, `is not valid JSON: ${error.message}`);
    continue;
  }
  for (const text of proseStrings(parsed, keys)) {
    const american = text.match(AMERICAN);
    if (american) fail(file, `American spelling "${american[0]}" in lab-authored prose`);
    for (const phrase of BANNED) {
      if (text.toLowerCase().includes(phrase)) fail(file, `banned phrase "${phrase}" in lab-authored prose`);
    }
  }
}

// Every Korean character on a page must be in the self-hosted Pretendard
// subset. A missing one is drawn alone in a system font, so a word mixes two
// typefaces of different size and weight. The fix is to re-run
// `node scripts/fetch-fonts.mjs` after `npm run build`.
const coverageFile = path.resolve('src/styles/fonts-ko-coverage.txt');
const covered = new Set(fs.existsSync(coverageFile) ? [...fs.readFileSync(coverageFile, 'utf8').trim()] : []);
const isKoreanGlyph = (ch) => {
  const c = ch.codePointAt(0);
  return (c >= 0x1100 && c <= 0x11ff) || (c >= 0x3130 && c <= 0x318f) || (c >= 0xac00 && c <= 0xd7af) || (c >= 0x4e00 && c <= 0x9fff);
};
const uncovered = new Map();
for (const file of htmlFiles) {
  const text = fs.readFileSync(file, 'utf8')
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<[^>]+>/g, ' ');
  for (const ch of text) if (isKoreanGlyph(ch) && !covered.has(ch) && !uncovered.has(ch)) uncovered.set(ch, file);
}
if (uncovered.size > 0) {
  fail(
    [...uncovered.values()][0],
    `${uncovered.size} Korean character(s) missing from the Pretendard subset (${[...uncovered.keys()].join('')}); run \`node scripts/fetch-fonts.mjs\` after building`,
  );
}

if (failures.length > 0) {
  console.error(`Build validation failed with ${failures.length} issue(s):\n${failures.join('\n')}`);
  process.exit(1);
}

console.log(`Validated ${htmlFiles.length} HTML pages: British English and Korean editions, hreflang, prose, banned phrases, colour themes, contrast, heading order, email spacing, images, JSON-LD, TODOs, and internal links.`);
