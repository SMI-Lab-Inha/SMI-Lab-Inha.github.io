import { z } from 'astro/zod';

import alumniRaw from './alumni.json';
import linksRaw from './links.json';
import membersRaw from './members.json';
import newsRaw from './news.json';
import projectsRaw from './projects.json';
import publicationTagsRaw from './publication-tags.json';
import publicationsRaw from './publications.json';
import recruitmentRaw from './recruitment.json';
import researchAreasRaw from './research-areas.json';
import softwareRaw from './software.json';
import teachingRaw from './teaching.json';

const optionalUrl = z.union([z.literal(''), z.url()]);
const optionalText = z.string();

export const memberSchema = z.object({
  name: z.string().min(1),
  nameKo: optionalText,
  year: optionalText,
  topic: optionalText,
  photo: optionalText,
  email: z.union([z.literal(''), z.email()]),
  role: optionalText,
  // The Korean edition's wording. Written for Korean readers, not translated.
  ko: z.object({ topic: optionalText, role: optionalText }),
});

// Former members, not only graduates: an undergraduate researcher who goes on to
// industry is listed too (director, 2026-12-18, superseding MSc/PhD only).
export const alumniSchema = z.object({
  name: z.string().min(1),
  nameKo: optionalText,
  /** The role held in the lab, or the degree earned there. */
  degree: optionalText,
  /** Month joined the lab and month of graduation, as YYYY-MM, or empty. */
  joined: z.union([z.literal(''), z.string().regex(/^\d{4}-\d{2}$/)]).default(''),
  graduated: z.union([z.literal(''), z.string().regex(/^\d{4}-\d{2}$/)]).default(''),
  topic: optionalText,
  thesis: optionalText,
  now: optionalText,
  photo: optionalText,
  // The Korean edition's wording. Written for Korean readers, not translated.
  ko: z
    .object({ degree: optionalText, topic: optionalText, thesis: optionalText, now: optionalText })
    .default({ degree: '', topic: '', thesis: '', now: '' }),
});

export const publicationSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/).optional(),
  acceptedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  type: z.enum(['journal', 'conference']),
  authors: z.string().min(1),
  title: z.string().min(1),
  venue: z.string().min(1),
  year: z.string().regex(/^\d{4}$/),
  volume: optionalText,
  pages: optionalText,
  doi: optionalText,
  code: optionalUrl.optional().default(''),
  data: optionalUrl.optional().default(''),
  preprint: optionalUrl.optional().default(''),
  tags: z.array(z.string().min(1)).optional().default([]),
  openAccess: z.boolean().optional().default(false),
  // Accepted, but not yet paginated or assigned a DOI.
  inPress: z.boolean().optional().default(false),
});

export const projectSchema = z.object({
  title: z.string().min(1),
  titleKo: optionalText,
  funder: z.string().min(1),
  // The agency that administers the award for the funder, e.g. KETEP for a ministry.
  agency: optionalText.optional().default(''),
  period: optionalText,
  role: z.enum(['Principal Investigator', 'Co-Investigator']),
  status: z.enum(['current', 'completed', 'planned']),
  summary: optionalText,
  awardNumber: optionalText.optional().default(''),
  url: optionalUrl.optional().default(''),
  relatedDois: z.array(z.string()).optional().default([]),
  ko: z.object({ funder: z.string().min(1), agency: optionalText, summary: optionalText }),
});

export const softwareSchema = z.object({
  name: z.string().min(1),
  expansion: optionalText,
  // One line for the home page list; the description is for the software page.
  short: optionalText.optional().default(''),
  description: z.string().min(1),
  status: z.enum(['public', 'beta', 'alpha', 'in-development']),
  language: z.string().optional().default(''),
  licence: z.string().optional().default(''),
  repo: optionalUrl,
  docs: optionalUrl,
  // Shown on the home page. Set explicitly rather than inferred from status:
  // release state says nothing about whether a package represents the lab.
  featured: z.boolean().optional().default(false),
  // `name` only where the English name is itself a description.
  ko: z.object({ name: z.string().optional(), short: optionalText, description: z.string().min(1) }),
});

export const newsSchema = z.object({
  date: z.union([z.literal(''), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]),
  display: optionalText,
  title: z.string().min(1),
  // Fixes the URL when a title is reworded after publication.
  slug: optionalText.optional().default(''),
  body: optionalText,
  link: optionalUrl.or(z.string().startsWith('/')),
  linkText: optionalText,
  image: optionalText,
  imageAlt: optionalText,
  pinned: z.boolean().optional().default(false),
  kind: z.enum(['news', 'recruitment']).optional().default('news'),
  ko: z.object({
    title: z.string().min(1),
    display: optionalText,
    body: optionalText,
    linkText: optionalText,
    imageAlt: optionalText,
  }),
});

export const recruitmentSchema = z.object({
  active: z.boolean(),
  intake: z.string().min(1),
  positions: z.array(
    z.object({
      degree: z.enum(['MSc', 'PhD', 'Postdoctoral']),
      count: z.number().int().positive(),
    }),
  ),
  openUntil: z.union([z.literal(''), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]),
  undergraduateSlotsAvailable: z.boolean(),
  summary: z.string().min(1),
  // Research area slugs listed on Join us. Not every area is recruiting.
  areas: z.array(z.string()).default([]),
  contact: z.email(),
  ko: z.object({ intake: z.string().min(1), summary: z.string().min(1) }),
});

export const researchAreaSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  aliases: z.array(z.string().regex(/^[a-z0-9-]+$/)).default([]),
  software: z.array(z.string()).default([]),
  highlightSoftware: z.array(z.string()).default([]),
  projectTitles: z.array(z.string()).default([]),
  selectedIds: z.array(z.string()).default([]),
  development: optionalText.optional(),
  title: z.string().min(1),
  summary: z.string().min(1),
  // One line for the card on the home page, where the full summary is too long
  // to read at a glance, plus the terms a visitor might be scanning for.
  short: z.string().min(1).max(120),
  keywords: z.array(z.string().min(1)).min(2).max(4),
  // One figure per thrust, drawn from the lab's own models and results. A
  // figure without alt text and a caption is not publishable, so the three
  // fields stand or fall together.
  figure: optionalText.optional(),
  figureAlt: optionalText.optional(),
  figureCaption: optionalText.optional(),
  topics: z.array(z.string().min(1)).min(1),
  methods: optionalText.optional(),
  selected: z.array(z.string()).optional(),
  funding: z.array(z.string()).optional(),
  lineage: optionalText.optional(),
  emerging: optionalText.optional(),
  ko: z.object({
    title: z.string().min(1),
    short: z.string().min(1).max(120),
    // The Korean site's own name for the area, in the vocabulary Korean industry
    // and students use (cf. shipyard research recruitment), with two or three
    // concrete lines of work. Not a translation of the ISSC committee title.
    field: z.string().min(1).max(40),
    work: z.array(z.string().min(1)).min(2).max(4),
    summary: z.string().min(1),
    topics: z.array(z.string().min(1)).min(1),
    methods: optionalText.optional(),
    development: optionalText.optional(),
    lineage: optionalText.optional(),
  }),
});

export const teachingSchema = z.object({
  code: z.string().min(1),
  title: z.string().min(1),
  titleKo: optionalText,
  level: z.enum(['Undergraduate', 'Graduate']),
  semester: optionalText,
  semesterKo: optionalText,
  description: optionalText,
});

export const linkGroupSchema = z.object({
  group: z.string().min(1),
  groupKo: z.string().min(1),
  items: z.array(
    z.object({
      label: z.string().min(1),
      // Korean organisations by their Korean names. Foreign names and journal
      // titles are left as they are, which is how Korean readers meet them too.
      labelKo: z.string().optional(),
      url: optionalUrl,
      note: optionalText,
    }),
  ),
});

export const members = z.array(memberSchema).parse(membersRaw);
export const alumni = z.array(alumniSchema).parse(alumniRaw);

/** True once the graduation month is over, judged at build time; until then the
 *  pages say "graduating" (졸업 예정), and the next deploy after it flips them. */
export function hasGraduated(ym: string, now = new Date()): boolean {
  const [y, m] = ym.split('-').map(Number);
  return now >= new Date(y, m, 1);
}
export const publications = z.array(publicationSchema).parse(publicationsRaw);
export const publicationTags = z.array(z.string().min(1)).parse(publicationTagsRaw);
export const projects = z.array(projectSchema).parse(projectsRaw);
export const software = z.array(softwareSchema).parse(softwareRaw);
export const news = z.array(newsSchema).parse(newsRaw);
export const recruitment = recruitmentSchema.parse(recruitmentRaw);
export const researchAreas = z.array(researchAreaSchema).parse(researchAreasRaw);
export const teaching = z.array(teachingSchema).parse(teachingRaw);
export const links = z.array(linkGroupSchema).parse(linksRaw);

// Tags are a controlled vocabulary so a typo fails the build rather than
// creating a one-off pill that looks like a real category.
const allowedTags = new Set(publicationTags);
const usedTags = new Set<string>();
for (const publication of publications) {
  if (publication.tags.length === 0) {
    throw new Error(`Publication "${publication.title}" has no tags. Add at least one.`);
  }
  for (const tag of publication.tags) {
    if (!allowedTags.has(tag)) {
      throw new Error(
        `Publication "${publication.title}" uses an unknown tag: "${tag}". ` +
          'Add it to publication-tags.json or correct the spelling.',
      );
    }
    usedTags.add(tag);
  }
}
for (const tag of publicationTags) {
  if (!usedTags.has(tag)) {
    throw new Error(`Tag "${tag}" is declared in publication-tags.json but no publication uses it.`);
  }
}

const dois = new Set(publications.map((publication) => publication.doi).filter(Boolean));
const anchors = researchAreas.flatMap((area) => [area.slug, ...area.aliases]);
if (new Set(anchors).size !== anchors.length) throw new Error('Duplicate research anchor');
const publicationIds = publications.map((paper) => paper.id).filter(Boolean);
if (new Set(publicationIds).size !== publicationIds.length) throw new Error('Duplicate publication ID');
for (const area of researchAreas) {
  for (const name of [...area.software, ...area.highlightSoftware]) {
    if (!software.some((pkg) => pkg.name === name)) throw new Error(`Unknown research software: ${name}`);
  }
  for (const title of area.projectTitles) {
    if (!projects.some((project) => project.title === title)) throw new Error(`Unknown research project: ${title}`);
  }
  for (const id of area.selectedIds) {
    if (!publicationIds.includes(id)) throw new Error(`Unknown selected publication: ${id}`);
  }
  for (const doi of area.selected ?? []) {
    if (!dois.has(doi)) {
      throw new Error(`Research area "${area.slug}" references an unknown DOI: ${doi}`);
    }
  }
  // A figure that arrives without alt text degrades the page for anyone using a
  // screen reader, and one without a caption states nothing. Refuse a partial set.
  // Each aside the English edition carries must exist in the Korean one too.
  for (const field of ['methods', 'development', 'lineage'] as const) {
    if (Boolean(area[field]) !== Boolean(area.ko[field])) {
      throw new Error(`Research area "${area.slug}" has ${field} in one edition but not the other.`);
    }
  }
  const figureParts = [area.figure, area.figureAlt, area.figureCaption].filter(Boolean).length;
  if (figureParts > 0 && figureParts < 3) {
    throw new Error(
      `Research area "${area.slug}" has an incomplete figure. ` +
        'Set figure, figureAlt and figureCaption together, or none of them.',
    );
  }
}

export type Member = z.infer<typeof memberSchema>;
export type Publication = z.infer<typeof publicationSchema>;
export type Project = z.infer<typeof projectSchema>;
export type Software = z.infer<typeof softwareSchema>;
export type NewsItem = z.infer<typeof newsSchema>;
export type ResearchArea = z.infer<typeof researchAreaSchema>;
