// The Korean edition's menu, in the manner of the department site
// naoe.inha.ac.kr: short unspaced top menus (연구실소개 · 연구활동 · 연구실적 ·
// 연구실소식 · 학생모집), not a translation of the English navigation. The
// Korean site is its own site for Inha students and Korean industry (director,
// 2026-12-03). Teaching and external links are deliberately not in it.

export interface KoNavItem {
  label: string;
  href: string;
  /** One line under the label on quick-link tiles. */
  note?: string;
}

export interface KoNavSection {
  label: string;
  href: string;
  children: KoNavItem[];
}

export const koNav: KoNavSection[] = [
  {
    label: '연구실소개',
    href: '/ko/team/',
    children: [
      { label: '지도교수', href: '/ko/team/director/', note: '서재훈 교수 약력' },
      { label: '구성원', href: '/ko/team/current-members/', note: '학생 연구원과 연구 주제' },
      { label: '졸업생', href: '/ko/team/alumni/', note: '졸업생의 진로' },
    ],
  },
  {
    // Not 연구분야: that is the first page under it, and the menu read 연구분야 › 연구분야
    // (director, 2026-12-17).
    label: '연구활동',
    href: '/ko/research/',
    children: [
      { label: '연구분야', href: '/ko/research/research-areas/', note: '주요 연구분야 소개' },
      { label: '연구과제', href: '/ko/research/projects/', note: '수행 중인 과제와 지원기관' },
      { label: '소프트웨어·장비', href: '/ko/research/software/', note: '자체 소프트웨어와 전산 장비' },
    ],
  },
  {
    label: '연구실적',
    href: '/ko/publications/',
    children: [
      { label: '논문 실적', href: '/ko/publications/', note: '논문 실적 요약' },
      { label: '학술지 논문', href: '/ko/publications/journal-papers/', note: '국제학술지 게재 논문' },
      { label: '학술대회 논문', href: '/ko/publications/conference-proceedings/', note: '국제학술대회 발표 논문' },
    ],
  },
  // A section that is a single page is a plain link: no dropdown, no left menu.
  { label: '연구실소식', href: '/ko/news/', children: [] },
  { label: '학생모집', href: '/ko/join-us/', children: [] },
];

const trim = (p: string) => (p.endsWith('/') ? p : `${p}/`);

/** The section and page a Korean path belongs to, for breadcrumb and left menu. */
export function koLocate(pathname: string): { section?: KoNavSection; page?: KoNavItem } {
  const path = trim(pathname);
  for (const section of koNav) {
    const page = section.children.find((child) => child.href === path);
    if (page) return { section, page };
  }
  // Pages outside the menu (section landings, news items, alumni) fall under
  // the section whose path they extend.
  const section = koNav.find((s) => path.startsWith(s.href) || s.children.some((c) => path.startsWith(c.href)));
  return { section };
}
