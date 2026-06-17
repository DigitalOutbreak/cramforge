import { NextResponse } from "next/server";
import { getBook } from "@/lib/books/catalog";
import { getChapterHtml } from "@/lib/books/chapters.server";

export const dynamic = "force-dynamic";

export type SearchEntry = {
  chapter: number;
  /** anchor id of the enclosing section ("" = top of chapter) */
  id: string;
  heading: string;
  text: string;
};

function stripTags(html: string) {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#?[a-z0-9]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractSections(chapter: number, title: string, html: string) {
  // Footnote/reference blocks make terrible search results; cut them off.
  const cutoff = html.indexOf('<div data-type="footnotes">');
  const body = cutoff === -1 ? html : html.slice(0, cutoff);

  // section starts: O'Reilly-style container divs OR ingested h2 anchors
  const re =
    /<(?:div|section) class="(?:chapter|sect[123])" id="([^"]+)">|<h2[^>]*\bid="([^"]+)"[^>]*>/g;
  const marks: Array<{ id: string; start: number }> = [];
  for (let m = re.exec(body); m; m = re.exec(body)) {
    marks.push({ id: m[1] ?? m[2], start: m.index });
  }
  if (!marks.length) marks.push({ id: "", start: 0 });

  const entries: SearchEntry[] = [];
  for (let i = 0; i < marks.length; i++) {
    const chunk = body.slice(marks[i].start, marks[i + 1]?.start);
    const headingMatch = chunk.match(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/);
    const heading = headingMatch
      ? stripTags(headingMatch[1]).replace(/^Chapter \d+\.\s*/, "")
      : title;
    const text = stripTags(
      headingMatch
        ? chunk.slice(headingMatch.index! + headingMatch[0].length)
        : chunk,
    );
    if (text) {
      entries.push({ chapter, id: marks[i].id, heading, text });
    }
  }
  return entries;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ book: string }> },
) {
  const { book: slug } = await params;
  const book = getBook(slug);
  if (!book) {
    return NextResponse.json({ error: "unknown book" }, { status: 404 });
  }

  const all = await Promise.all(
    book.chapters.map(async (c) =>
      extractSections(c.n, c.title, await getChapterHtml(slug, c.n)),
    ),
  );

  return NextResponse.json(all.flat(), {
    headers: { "Cache-Control": "private, max-age=3600" },
  });
}
