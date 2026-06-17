import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getBook, parseChapterParam } from "@/lib/books/catalog";
import { getChapterHtml } from "@/lib/books/chapters.server";
import { FootnotePopover } from "@/components/ddia/footnote-popover";
import { Highlighter } from "@/components/ddia/highlighter";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ book: string; chapter: string }>;
}): Promise<Metadata> {
  const { book: slug, chapter } = await params;
  const book = getBook(slug);
  const n = book ? parseChapterParam(book, chapter) : null;
  const meta = book && n ? book.chapters.find((c) => c.n === n) : null;
  return {
    title:
      meta && book ? `${meta.title} — ${book.title}` : (book?.title ?? "Reader"),
  };
}

export default async function ChapterPage({
  params,
}: {
  params: Promise<{ book: string; chapter: string }>;
}) {
  const { book: slug, chapter } = await params;
  const book = getBook(slug);
  if (!book) notFound();
  const n = parseChapterParam(book, chapter);
  if (!n) notFound();

  const html = await getChapterHtml(slug, n);

  return (
    <>
      <article
        className="book-content"
        dangerouslySetInnerHTML={{ __html: html }}
      />
      <FootnotePopover />
      <Highlighter book={slug} chapter={n} />
    </>
  );
}
