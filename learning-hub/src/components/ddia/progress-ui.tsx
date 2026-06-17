"use client";

import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  LocateFixed,
  RotateCcw,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { useSyncExternalStore } from "react";
import {
  catalog,
  chapterDisplayTitle,
  chapterLongLabel,
  chapterPath,
  getBook,
} from "@/lib/books/catalog";
import {
  bookProgress,
  clearAllProgress,
  clearProgress,
  isComplete,
  lastReadChapter,
  markBookFinished,
  overrideProgress,
  readProgress,
  subscribeProgress,
  useChapterProgress,
} from "@/lib/ddia/progress";
import { cn } from "@/lib/utils";

/** "3/12 · 41%" style badge for a whole book (library rows). */
export function BookProgressBadge({ book }: { book: string }) {
  const snapshot = useSyncExternalStore(
    subscribeProgress,
    () => {
      const meta = getBook(book);
      if (!meta) return "";
      const p = bookProgress(book, meta.chapters.map((c) => c.n));
      if (!p.started) return "";
      return p.finished === p.total
        ? "done"
        : `${p.finished}/${p.total} · ${Math.round(p.pct * 100)}%`;
    },
    () => "",
  );

  if (!snapshot) return null;

  if (snapshot === "done") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 text-[0.7rem] font-medium text-[var(--accent-link,theme(colors.teal.600))]">
        <CheckCircle2 className="size-3.5" /> read
      </span>
    );
  }

  return (
    <span className="shrink-0 text-[0.7rem] tabular-nums text-muted-foreground">
      {snapshot}
    </span>
  );
}

/** Cross-book "continue reading" card for the library home. */
export function ContinueReadingCard() {
  const snapshot = useSyncExternalStore(
    subscribeProgress,
    () => {
      let best: { slug: string; chapter: number; updatedAt: number; pct: number } | null =
        null;
      for (const book of catalog) {
        const last = lastReadChapter(book.slug, book.chapters.map((c) => c.n));
        if (last && (!best || last.progress.updatedAt > best.updatedAt)) {
          best = {
            slug: book.slug,
            chapter: last.chapter,
            updatedAt: last.progress.updatedAt,
            pct: last.progress.pct,
          };
        }
      }
      return best ? JSON.stringify(best) : "";
    },
    () => "",
  );

  if (!snapshot) return null;
  const best = JSON.parse(snapshot) as {
    slug: string;
    chapter: number;
    pct: number;
  };
  const book = getBook(best.slug);
  const ch = book?.chapters.find((c) => c.n === best.chapter);
  if (!book || !ch) return null;

  return (
    <div className="mx-auto mt-8 flex max-w-xl items-center justify-between gap-4 rounded-xl border bg-card px-5 py-4 text-left">
      <div className="min-w-0">
        <div className="eyebrow">Continue reading</div>
        <div className="mt-1 truncate font-medium tracking-[-0.01em]">
          {book.title}
        </div>
        <div className="mt-0.5 truncate text-xs tabular-nums text-muted-foreground">
          {chapterDisplayTitle(ch)} · {Math.round(best.pct * 100)}%
        </div>
      </div>
      <Link
        href={chapterPath(book.slug, ch.n)}
        className={cn(buttonVariants({ size: "sm" }), "shrink-0 gap-1.5")}
      >
        <BookOpen className="size-4" />
        Resume
        <ArrowRight className="size-4" />
      </Link>
    </div>
  );
}

/**
 * Right-click menu for a book row: mark every chapter read or reset the book.
 */
export function BookContextMenu({
  book,
  children,
}: {
  book: string;
  children: React.ReactNode;
}) {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const snapshot = useSyncExternalStore(
    subscribeProgress,
    () => {
      const meta = getBook(book);
      if (!meta) return "";
      const p = bookProgress(book, meta.chapters.map((c) => c.n));
      if (!p.started) return "unread";
      return p.finished === p.total ? "read" : "started";
    },
    () => "",
  );
  const meta = getBook(book);

  if (!mounted || !meta) return <>{children}</>;

  const chapterNumbers = meta.chapters.map((c) => c.n);

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onSelect={() => markBookFinished(book, chapterNumbers)}>
          <CheckCircle2 /> {snapshot === "read" ? "Keep marked as read" : "Mark book as read"}
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem
          variant="destructive"
          onSelect={() => clearAllProgress(book, chapterNumbers)}
        >
          <RotateCcw /> Reset book progress
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

/**
 * Right-click menu for a chapter row: fix up reading progress after skimming
 * ahead ("set to my position"), mark finished, or reset to 0%.
 */
export function ChapterContextMenu({
  book,
  chapter,
  isCurrent = false,
  children,
}: {
  book: string;
  chapter: number;
  /** chapter is open in the reader — enables "set progress to my position" */
  isCurrent?: boolean;
  children: React.ReactNode;
}) {
  // Radix's ContextMenu trigger styles don't SSR identically; render the bare
  // child until mounted so hydration matches, then attach the menu.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  function setToMyPosition() {
    const el = document.querySelector(".book-content")?.parentElement;
    if (!el) return;
    const scrollable = el.scrollHeight - el.clientHeight;
    const pct =
      scrollable <= 0
        ? 1
        : Math.min(1, (el.scrollTop + el.clientHeight * 0.1) / scrollable);
    overrideProgress(book, chapter, Math.round(el.scrollTop), pct);
  }

  function markFinished() {
    overrideProgress(book, chapter, readProgress(book, chapter)?.scrollTop ?? 0, 1);
  }

  if (!mounted) return <>{children}</>;

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent>
        {isCurrent && (
          <ContextMenuItem onSelect={setToMyPosition}>
            <LocateFixed /> Set progress to my position
          </ContextMenuItem>
        )}
        <ContextMenuItem onSelect={markFinished}>
          <CheckCircle2 /> Mark as finished
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem variant="destructive" onSelect={() => clearProgress(book, chapter)}>
          <RotateCcw /> Reset to 0%
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

/** Tiny progress ring; turns into a check once the chapter is finished. */
export function ChapterProgressRing({
  book,
  chapter,
  className,
}: {
  book: string;
  chapter: number;
  className?: string;
}) {
  const progress = useChapterProgress(book, chapter);

  if (!progress || progress.pct < 0.01) return null;

  if (isComplete(progress)) {
    return (
      <CheckCircle2
        aria-label="Chapter finished"
        className={cn("size-4 text-[var(--accent-link,theme(colors.teal.600))]", className)}
      />
    );
  }

  const r = 6;
  const c = 2 * Math.PI * r;

  return (
    <svg
      viewBox="0 0 16 16"
      aria-label={`${Math.round(progress.pct * 100)}% read`}
      className={cn("size-4 -rotate-90", className)}
    >
      <circle
        cx="8"
        cy="8"
        r={r}
        fill="none"
        strokeWidth="2.5"
        className="stroke-border"
      />
      <circle
        cx="8"
        cy="8"
        r={r}
        fill="none"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - progress.pct)}
        className="stroke-[var(--accent-link,theme(colors.teal.600))]"
      />
    </svg>
  );
}

/** Inline percent label for lists (TOC). */
export function ChapterProgressLabel({
  book,
  chapter,
}: {
  book: string;
  chapter: number;
}) {
  const progress = useChapterProgress(book, chapter);

  if (!progress || progress.pct < 0.01) return null;

  return (
    <span className="ml-auto flex shrink-0 items-center gap-1 pl-2 text-[0.7rem] tabular-nums text-muted-foreground">
      {isComplete(progress) ? (
        <CheckCircle2 className="size-3.5 text-[var(--accent-link,theme(colors.teal.600))]" />
      ) : (
        `${Math.round(progress.pct * 100)}%`
      )}
    </span>
  );
}

/** "Continue where you left off" card for a book's home page. */
export function ResumeCard({ book }: { book: string }) {
  const bookMeta = getBook(book);
  const allNumbers = bookMeta?.chapters.map((c) => c.n) ?? [];
  // useChapterProgress subscribes to changes; reading the rest imperatively
  // is fine because any change re-renders via the subscribed hook below.
  const last =
    typeof window === "undefined" ? null : lastReadChapter(book, allNumbers);
  const live = useChapterProgress(book, last?.chapter ?? null);

  if (!bookMeta || !last || !live || live.pct < 0.01) return null;

  const finished = isComplete(live);
  const target = finished
    ? (bookMeta.chapters.find((c) => c.n === last.chapter + 1) ?? null)
    : (bookMeta.chapters.find((c) => c.n === last.chapter) ?? null);

  if (!target) return null;

  return (
    <div className="mx-auto mt-8 flex max-w-xl items-center justify-between gap-4 rounded-xl border bg-card px-5 py-4 text-left">
      <div className="min-w-0">
        <div className="eyebrow">{finished ? "Up next" : "Continue reading"}</div>
        <div className="mt-1 truncate font-medium tracking-[-0.01em]">
          {chapterLongLabel(target)} · {chapterDisplayTitle(target)}
        </div>
        {!finished && (
          <div className="mt-0.5 text-xs tabular-nums text-muted-foreground">
            {Math.round(live.pct * 100)}% read
          </div>
        )}
      </div>
      <Link
        href={chapterPath(book, target.n)}
        className={cn(buttonVariants({ size: "sm" }), "shrink-0 gap-1.5")}
      >
        <BookOpen className="size-4" />
        {finished ? "Start" : "Resume"}
        <ArrowRight className="size-4" />
      </Link>
    </div>
  );
}
