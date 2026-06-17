// Client-safe access to the ingested book catalog (no fs, no server-only).
import catalogData from "@/content/books/index.json";

export type BookChapter = {
  n: number;
  title: string;
  file: string;
  description?: string;
};

export type BookPart = {
  roman: string;
  name: string;
  blurb: string;
  chapters: number[];
};

export type Book = {
  slug: string;
  title: string;
  author: string;
  source?: string;
  parts?: BookPart[];
  chapters: BookChapter[];
};

export const catalog = catalogData as Book[];

export function getBook(slug: string): Book | undefined {
  return catalog.find((b) => b.slug === slug);
}

export function getBookChapter(
  slug: string,
  n: number,
): BookChapter | undefined {
  return getBook(slug)?.chapters.find((c) => c.n === n);
}

export function adjacentChapters(slug: string, n: number) {
  const book = getBook(slug);
  return {
    prev: book?.chapters.find((c) => c.n === n - 1) ?? null,
    next: book?.chapters.find((c) => c.n === n + 1) ?? null,
  };
}

export function chapterPath(slug: string, n: number) {
  return `/read/${slug}/${n}`;
}

export function parseChapterParam(book: Book, value: string): number | null {
  const n = Number.parseInt(value, 10);
  return Number.isInteger(n) && book.chapters.some((c) => c.n === n) ? n : null;
}

export function printedChapterNumber(chapter: BookChapter): number | null {
  const match = chapter.title.match(/^(\d+)[.:]?\s+/);
  return match ? Number.parseInt(match[1], 10) : null;
}

export function chapterDisplayTitle(chapter: BookChapter): string {
  return chapter.title.replace(/^\d+[.:]?\s+/, "");
}

export function chapterShortLabel(chapter: BookChapter): string {
  const printed = printedChapterNumber(chapter);
  if (printed !== null) return String(printed).padStart(2, "0");
  if (/^preface$/i.test(chapter.title)) return "P";
  if (/^glossary$/i.test(chapter.title)) return "G";
  return String(chapter.n).padStart(2, "0");
}

export function chapterLongLabel(chapter: BookChapter): string {
  const printed = printedChapterNumber(chapter);
  if (printed !== null) return `Ch ${printed}`;
  if (/^preface$/i.test(chapter.title)) return "Preface";
  if (/^glossary$/i.test(chapter.title)) return "Glossary";
  return `Ch ${chapter.n}`;
}
