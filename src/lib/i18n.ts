// Two editions of the site: British English at the root, Korean under /ko/.
//
// The Korean pages are written for Korean readers, not translated from the
// English ones (director, 3 December 2026), so the two editions share data and
// design but not wording. Each page view takes a `lang` and carries both
// editions' copy side by side, which keeps a change to one in view of the other.

export type Lang = 'en' | 'ko';

export const KO_PREFIX = '/ko';

export function langOf(url: URL): Lang {
  const p = url.pathname;
  return p === KO_PREFIX || p.startsWith(`${KO_PREFIX}/`) ? 'ko' : 'en';
}

/** The path with any /ko prefix removed: the route both editions share. */
export function basePath(pathname: string): string {
  if (pathname === KO_PREFIX || pathname === `${KO_PREFIX}/`) return '/';
  return pathname.startsWith(`${KO_PREFIX}/`) ? pathname.slice(KO_PREFIX.length) : pathname;
}

/** A site-internal href for the given edition. External, mailto and asset links pass through. */
export function href(path: string, lang: Lang): string {
  if (lang === 'en' || !path.startsWith('/') || path.startsWith('//')) return path;
  if (/^\/(images|fonts|_astro|publications\/publications\.(bib|ris)|news\/rss\.xml)(\/|$)/.test(path)) return path;
  if (path.startsWith(`${KO_PREFIX}/`) || path === KO_PREFIX) return path;
  return `${KO_PREFIX}${path}`;
}

/** The same page in the other edition. */
export function counterpart(pathname: string, lang: Lang): string {
  const base = basePath(pathname);
  return lang === 'en' ? href(base, 'ko') : base;
}

export const htmlLang: Record<Lang, string> = { en: 'en-GB', ko: 'ko' };
export const ogLocale: Record<Lang, string> = { en: 'en_GB', ko: 'ko_KR' };

/** Long dates in each edition's own form: 3 December 2026 / 2026년 12월 3일. */
export function longDate(iso: string, lang: Lang): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (lang === 'ko') return d ? `${y}년 ${m}월 ${d}일` : `${y}년 ${m}월`;
  const date = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  return new Intl.DateTimeFormat('en-GB', {
    ...(d ? { day: 'numeric' } : {}),
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

/** Korean writes a project period as 2025.03–2026.02, not 2025/3 – 2026/2. */
export const periodKo = (period: string): string =>
  period
    .replace(/(\d{4})\/(\d{1,2})/g, (_, y: string, m: string) => `${y}.${m.padStart(2, '0')}`)
    .replace(/\s*–\s*/g, '–');

// +82 32 860 7341 → 032‑860‑7341, the form Korean readers dial. The hyphens
// are non-breaking (U+2011), so a number never splits across lines.
export const telKo = (phone: string): string => phone.replace(/^\+82\s*/, '0').replace(/\s+/g, '‑');
