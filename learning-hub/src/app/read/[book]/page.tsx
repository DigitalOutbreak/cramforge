import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, ArrowRight, BookOpen, NotebookPen } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { ReadingSettings } from "@/components/ddia/reading-settings";
import { GenerateStudyMaterialsButton } from "@/components/study/generate-study-materials-button";
import {
  ChapterContextMenu,
  ChapterProgressRing,
  ResumeCard,
} from "@/components/ddia/progress-ui";
import {
  chapterDisplayTitle,
  chapterPath,
  chapterShortLabel,
  getBook,
  type Book,
  type BookChapter,
} from "@/lib/books/catalog";
import { getChapterStats } from "@/lib/books/chapters.server";
import { hasBookCheatsheet } from "@/lib/books/cheatsheets";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ book: string }>;
}): Promise<Metadata> {
  const { book: slug } = await params;
  return { title: getBook(slug)?.title ?? "Book" };
}

function ChapterRow({
  book,
  ch,
  minutes,
}: {
  book: Book;
  ch: BookChapter;
  minutes: number | undefined;
}) {
  return (
    <li>
      <ChapterContextMenu book={book.slug} chapter={ch.n}>
        <Link
          href={chapterPath(book.slug, ch.n)}
          className="group flex items-start gap-4 px-1 py-4 transition-colors hover:bg-muted/40"
        >
          <span className="w-6 shrink-0 pt-0.5 text-right font-mono text-sm font-medium tabular-nums text-[var(--accent-link)]">
            {chapterShortLabel(ch)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-medium tracking-[-0.01em] transition-colors group-hover:text-[var(--accent-link)]">
              {chapterDisplayTitle(ch)}
            </span>
            {ch.description && (
              <span className="mt-1 block max-w-2xl text-sm leading-6 text-muted-foreground">
                {ch.description}
              </span>
            )}
          </span>
          <span className="shrink-0 pt-1 text-xs tabular-nums text-muted-foreground">
            ~{minutes ?? "—"} min
          </span>
          <ChapterProgressRing
            book={book.slug}
            chapter={ch.n}
            className="shrink-0 self-start translate-y-0.5"
          />
          <ArrowRight className="size-4 shrink-0 -translate-x-1 translate-y-0.5 text-muted-foreground opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
        </Link>
      </ChapterContextMenu>
    </li>
  );
}

export default async function BookHome({
  params,
}: {
  params: Promise<{ book: string }>;
}) {
  const { book: slug } = await params;
  const book = getBook(slug);
  if (!book) notFound();

  const stats = new Map(
    await Promise.all(
      book.chapters.map(
        async (c) => [c.n, await getChapterStats(slug, c.n)] as const,
      ),
    ),
  );
  const totalMinutes = [...stats.values()].reduce((s, v) => s + v.minutes, 0);
  const hasCheatsheet = hasBookCheatsheet(slug);
  const cheatsheetHref = `/read/${slug}/cheatsheet`;

  return (
    <div className="mx-auto min-h-full max-w-5xl px-5 pb-24">
      <header className="flex h-14 items-center justify-between">
        <div className="flex items-center gap-2">
          <Link
            href="/read"
            className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "gap-1.5")}
          >
            <ArrowLeft className="size-4" />
            Library
          </Link>
        </div>
        <div className="flex items-center gap-1">
          {hasCheatsheet && (
            <Link
              href={cheatsheetHref}
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              Cheatsheet
            </Link>
          )}
          <ReadingSettings />
        </div>
      </header>

      <section className="border-b py-16 text-center">
        <div className="flex justify-center">
          <span className="eyebrow">
            {book.author || "Unknown author"} · ~{Math.round(totalMinutes / 60)}h
            read
          </span>
        </div>
        <h1 className="mx-auto mt-5 max-w-3xl text-4xl font-bold leading-[1.06] tracking-[-0.03em] sm:text-5xl">
          {book.title}
        </h1>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href={chapterPath(slug, book.chapters[0]?.n ?? 1)}
            className={cn(buttonVariants({ size: "lg" }), "gap-1.5")}
          >
            <BookOpen className="size-4" /> Start reading
            <ArrowRight className="size-4" />
          </Link>
          {hasCheatsheet && (
            <Link
              href={cheatsheetHref}
              className={cn(buttonVariants({ size: "lg", variant: "outline" }), "gap-1.5")}
            >
              <NotebookPen className="size-4" /> Open the cheatsheet
            </Link>
          )}
          <GenerateStudyMaterialsButton book={slug} size="lg" />
        </div>
        <ResumeCard book={slug} />
      </section>

      <main className="pt-2">
        {book.parts?.length ? (
          book.parts.map((part) => (
            <section
              key={part.roman}
              className="grid gap-x-12 gap-y-4 border-b py-12 last:border-b-0 md:grid-cols-[15rem_1fr]"
            >
              <div>
                <div className="eyebrow">Part {part.roman}</div>
                <h2 className="mt-2.5 text-[1.35rem] font-bold leading-snug tracking-[-0.02em]">
                  {part.name}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {part.blurb}
                </p>
              </div>
              <ul className="divide-y self-start">
                {part.chapters.map((n) => {
                  const ch = book.chapters.find((c) => c.n === n);
                  return ch ? (
                    <ChapterRow
                      key={n}
                      book={book}
                      ch={ch}
                      minutes={stats.get(n)?.minutes}
                    />
                  ) : null;
                })}
              </ul>
            </section>
          ))
        ) : (
          <section className="py-10">
            <ul className="divide-y">
              {book.chapters.map((ch) => (
                <ChapterRow
                  key={ch.n}
                  book={book}
                  ch={ch}
                  minutes={stats.get(ch.n)?.minutes}
                />
              ))}
            </ul>
          </section>
        )}
      </main>

      <footer className="mt-16 border-t pt-6 text-center text-sm text-muted-foreground">
        Study copy. Content © {book.author || "the author"}.
      </footer>
    </div>
  );
}
