import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ExternalLink,
  FileText,
  FileUp,
  SearchX,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { ReadingSettings } from "@/components/ddia/reading-settings";
import {
  BookContextMenu,
  BookProgressBadge,
  ContinueReadingCard,
} from "@/components/ddia/progress-ui";
import { PdfProgressBadge } from "@/components/ddia/pdf-reader";
import { catalog, getBook } from "@/lib/books/catalog";
import { getChapterStats } from "@/lib/books/chapters.server";
import { tracks, type CurriculumEntry } from "@/lib/books/curriculum";
import { getPdfBook } from "@/lib/books/pdf-books";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

async function bookMinutes(slug: string): Promise<number> {
  const book = getBook(slug);
  if (!book) return 0;
  const all = await Promise.all(
    book.chapters.map((c) => getChapterStats(slug, c.n)),
  );
  return all.reduce((s, v) => s + v.minutes, 0);
}

function EntryRow({
  entry,
  minutes,
}: {
  entry: CurriculumEntry;
  minutes: number;
}) {
  if (entry.kind === "book") {
    const book = getBook(entry.slug);
    if (!book) return null;
    return (
      <li>
        <BookContextMenu book={book.slug}>
          <Link
            href={`/read/${book.slug}`}
            className="group flex items-baseline gap-3 px-1 py-3 transition-colors hover:bg-muted/40"
          >
            <BookOpen className="size-4 shrink-0 self-center text-[var(--accent-link)]" />
            <span className="min-w-0 flex-1">
              <span className="block font-medium transition-colors group-hover:text-[var(--accent-link)]">
                {book.title}
              </span>
              {entry.note && (
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {entry.note}
                </span>
              )}
            </span>
            <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
              ~{Math.max(1, Math.round(minutes / 60))}h
            </span>
            <BookProgressBadge book={book.slug} />
            <ArrowRight className="size-4 shrink-0 -translate-x-1 self-center text-muted-foreground opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
          </Link>
        </BookContextMenu>
      </li>
    );
  }

  if (entry.kind === "pdfbook") {
    const pdf = getPdfBook(entry.slug);
    if (!pdf) return null;
    return (
      <li>
        <Link
          href={`/read/pdf/${pdf.slug}`}
          className="group flex items-baseline gap-3 px-1 py-3 transition-colors hover:bg-muted/40"
        >
          <FileText className="size-4 shrink-0 self-center text-[var(--accent-link)]" />
          <span className="min-w-0 flex-1">
            <span className="block font-medium transition-colors group-hover:text-[var(--accent-link)]">
              {pdf.title}
            </span>
            {entry.note && (
              <span className="mt-0.5 block text-xs text-muted-foreground">
                {entry.note}
              </span>
            )}
          </span>
          <span className="shrink-0 font-mono text-[0.65rem] uppercase tracking-wider text-muted-foreground">
            PDF
          </span>
          <PdfProgressBadge slug={pdf.slug} />
          <ArrowRight className="size-4 shrink-0 -translate-x-1 self-center text-muted-foreground opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
        </Link>
      </li>
    );
  }

  if (entry.kind === "external") {
    return (
      <li>
        <a
          href={entry.href}
          target="_blank"
          rel="noreferrer"
          className="group flex items-baseline gap-3 px-1 py-3 transition-colors hover:bg-muted/40"
        >
          <ExternalLink className="size-4 shrink-0 self-center text-muted-foreground" />
          <span className="min-w-0 flex-1">
            <span className="block font-medium transition-colors group-hover:text-[var(--accent-link)]">
              {entry.title}
            </span>
            {entry.note && (
              <span className="mt-0.5 block text-xs text-muted-foreground">
                {entry.note}
              </span>
            )}
          </span>
        </a>
      </li>
    );
  }

  const Icon = entry.kind === "pdf" ? FileText : SearchX;
  const tag = entry.kind === "pdf" ? "PDF · reader coming" : "to acquire";
  return (
    <li className="flex items-baseline gap-3 px-1 py-3 opacity-65">
      <Icon className="size-4 shrink-0 self-center text-muted-foreground" />
      <span className="min-w-0 flex-1">
        <span className="block font-medium">
          {entry.title}
          {entry.author && (
            <span className="ml-2 text-xs font-normal text-muted-foreground">
              {entry.author}
            </span>
          )}
        </span>
        {entry.note && (
          <span className="mt-0.5 block text-xs text-muted-foreground">
            {entry.note}
          </span>
        )}
      </span>
      <span className="shrink-0 font-mono text-[0.65rem] uppercase tracking-wider text-muted-foreground">
        {tag}
      </span>
    </li>
  );
}

export default async function LibraryHome() {
  const minutes = new Map(
    await Promise.all(
      catalog.map(async (b) => [b.slug, await bookMinutes(b.slug)] as const),
    ),
  );
  const totalChapters = catalog.reduce((s, b) => s + b.chapters.length, 0);
  const totalHours = Math.round(
    [...minutes.values()].reduce((s, v) => s + v, 0) / 60,
  );

  return (
    <div className="mx-auto min-h-full max-w-5xl px-5 pb-24">
      <header className="flex h-14 items-center justify-between">
        <div className="flex items-center gap-2">
          <Link
            href="/"
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "min-h-11 gap-1.5 px-3",
            )}
          >
            <ArrowLeft className="size-4" />
            Home
          </Link>
          <span className="text-sm font-semibold">Library</span>
        </div>
        <div className="flex items-center gap-1">
          <Link
            href="/upload"
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "min-h-11 gap-1.5 px-3",
            )}
          >
            <FileUp className="size-4" />
            Upload
          </Link>
          <ReadingSettings />
        </div>
      </header>

      <section className="border-b py-16 text-center">
        <div className="flex justify-center">
          <span className="eyebrow">Study library</span>
        </div>
        <h1 className="mx-auto mt-5 max-w-2xl text-4xl font-bold leading-[1.06] sm:text-5xl">
          Your imported books live here.
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-lg text-muted-foreground">
          Upload EPUBs, read them chapter by chapter, search across sections,
          and keep progress tied to the source material.
        </p>
        <p className="mt-5 text-[13px] text-muted-foreground">
          {catalog.length} readable book{catalog.length === 1 ? "" : "s"} ·{" "}
          {totalChapters} chapter{totalChapters === 1 ? "" : "s"} · ~
          {totalHours}h of reading
        </p>
        <ContinueReadingCard />
      </section>

      <main className="pt-2">
        {tracks.length ? (
          tracks.map((track, i) => (
            <section
              key={track.id}
              id={track.id}
              className="grid scroll-mt-16 gap-x-12 gap-y-4 border-b py-12 last:border-b-0 md:grid-cols-[15rem_1fr]"
            >
              <div>
                <div className="eyebrow">
                  Track {String(i + 1).padStart(2, "0")}
                </div>
                <h2 className="mt-2.5 text-[1.35rem] font-bold leading-snug">
                  {track.name}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {track.blurb}
                </p>
              </div>
              <ul className="divide-y self-start">
                {track.entries.map((entry, j) => (
                  <EntryRow
                    key={j}
                    entry={entry}
                    minutes={
                      entry.kind === "book" ? (minutes.get(entry.slug) ?? 0) : 0
                    }
                  />
                ))}
              </ul>
            </section>
          ))
        ) : catalog.length ? (
          <section className="py-10">
            <ul className="divide-y">
              {catalog.map((book) => (
                <EntryRow
                  key={book.slug}
                  entry={{ kind: "book", slug: book.slug, note: book.author }}
                  minutes={minutes.get(book.slug) ?? 0}
                />
              ))}
            </ul>
          </section>
        ) : (
          <section className="py-16 text-center">
            <FileUp className="mx-auto size-8 text-muted-foreground" />
            <h2 className="mt-4 text-2xl font-bold">No books yet</h2>
            <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">
              This reusable package starts empty. Upload a DRM-free EPUB to
              create the first book in the library.
            </p>
            <Link
              href="/upload"
              className={cn(buttonVariants({ size: "lg" }), "mt-6 gap-2")}
            >
              <FileUp className="size-4" />
              Upload EPUB
            </Link>
          </section>
        )}
      </main>

      <footer className="mt-16 border-t pt-6 text-center text-sm text-muted-foreground">
        Bring your own study material. Imported content remains local to this app.
      </footer>
    </div>
  );
}
