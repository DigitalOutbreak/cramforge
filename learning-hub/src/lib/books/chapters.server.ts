import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { getBookChapter } from "@/lib/books/catalog";

/** Read a cleaned chapter HTML fragment for any ingested book. */
export async function getChapterHtml(slug: string, n: number): Promise<string> {
  const chapter = getBookChapter(slug, n);
  if (!chapter) throw new Error(`no chapter ${n} in ${slug}`);
  const full = path.join(
    process.cwd(),
    "src",
    "content",
    "books",
    slug,
    "chapters",
    chapter.file,
  );
  return fs.readFile(full, "utf-8");
}

export type ChapterStats = { words: number; minutes: number };

const statsCache = new Map<string, ChapterStats>();

/** Word count + estimated reading time (~230 wpm) for a chapter. */
export async function getChapterStats(
  slug: string,
  n: number,
): Promise<ChapterStats> {
  const key = `${slug}:${n}`;
  const cached = statsCache.get(key);
  if (cached) return cached;

  const html = await getChapterHtml(slug, n);
  const text = html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ");
  const words = text.split(/\s+/).filter(Boolean).length;
  const stats = { words, minutes: Math.max(1, Math.round(words / 230)) };
  statsCache.set(key, stats);
  return stats;
}
