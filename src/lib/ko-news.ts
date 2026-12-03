// The Korean news board's order and labels, shared by the list and each post
// so that 이전글/다음글 follow the list. Pinned items lead, dated items run newest
// first, undated items keep their input order (no date is ever invented).
import { news, type NewsItem } from '../data/content';

const pinned = news.filter((n) => n.pinned);
const dated = news.filter((n) => !n.pinned && n.date).sort((a, b) => b.date.localeCompare(a.date));
const undated = news.filter((n) => !n.pinned && !n.date);
export const boardNews: NewsItem[] = [...pinned, ...dated, ...undated];

// 2026-11-24 → 2026.11.24, as Korean boards write dates.
export const dotDate = (iso: string) => iso.replaceAll('-', '.');

// "N" marks an item from the last 45 days, as Korean notice boards do.
const now = Date.now();
export const isNew = (date: string) => Boolean(date) && now - new Date(`${date}T00:00:00Z`).getTime() < 45 * 86_400_000;
