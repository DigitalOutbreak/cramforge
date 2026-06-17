"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CornerDownRight,
  Library,
  List,
  LocateFixed,
  Home,
  NotebookPen,
} from "lucide-react";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  ChapterContextMenu,
  ChapterProgressLabel,
} from "@/components/ddia/progress-ui";
import {
  chapterDisplayTitle,
  chapterPath,
  chapterShortLabel,
  type Book,
  type BookChapter,
} from "@/lib/books/catalog";
import { clearAllProgress, overrideProgress } from "@/lib/ddia/progress";
import { cn } from "@/lib/utils";

export function TocSheet({
  book,
  triggerClassName,
  open: controlledOpen,
  onOpenChange,
}: {
  book: Book;
  triggerClassName?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = controlledOpen ?? uncontrolledOpen;
  const setOpen = onOpenChange ?? setUncontrolledOpen;
  const [sections, setSections] = useState<Array<{ id: string; label: string }>>(
    [],
  );
  const pathname = usePathname();
  const match = pathname.match(/\/read\/[^/]+\/(\d+)/);
  const current = match ? Number.parseInt(match[1], 10) : null;

  // top-level sections of the open chapter, read from the rendered book
  useEffect(() => {
    if (!open || current === null) return;
    const frame = window.requestAnimationFrame(() => {
      const nodes = document.querySelectorAll(
        ".book-content div.sect1[id], .book-content section.sect1[id]",
      );
      let found = Array.from(nodes).map((div) => ({
        id: div.id,
        label: div.querySelector("h1, h2, h3")?.textContent?.trim() ?? div.id,
      }));
      if (!found.length) {
        // generic books: top-level h2 headings (ids injected at ingest time)
        found = Array.from(
          document.querySelectorAll(".book-content h2[id]"),
        ).map((h) => ({
          id: h.id,
          label: h.textContent?.trim() ?? h.id,
        }));
      }
      setSections(found);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open, current]);

  function jumpToSection(id: string) {
    document.getElementById(id)?.scrollIntoView({ block: "start" });
    setOpen(false);
  }

  /** Pin reading progress to a section's position without scrolling there. */
  function setProgressToSection(id: string) {
    const target = document.getElementById(id);
    const container = document.querySelector(".book-content")?.parentElement;
    if (!target || !container || current === null) return;

    const top =
      target.getBoundingClientRect().top -
      container.getBoundingClientRect().top +
      container.scrollTop;
    const scrollable = container.scrollHeight - container.clientHeight;
    const scrollTop = Math.max(0, Math.min(top, scrollable));
    const pct =
      scrollable <= 0
        ? 1
        : Math.min(1, (scrollTop + container.clientHeight * 0.1) / scrollable);
    overrideProgress(book.slug, current, Math.round(scrollTop), pct);
  }

  function ChapterRow({ ch }: { ch: BookChapter }) {
    const isCurrent = current === ch.n;
    return (
      <li>
        <ChapterContextMenu book={book.slug} chapter={ch.n} isCurrent={isCurrent}>
          <Link
            href={chapterPath(book.slug, ch.n)}
            onClick={() => setOpen(false)}
            aria-current={isCurrent ? "page" : undefined}
            className={cn(
              "flex items-baseline gap-3 rounded-md px-3 py-2 text-sm transition-colors",
              isCurrent
                ? "bg-muted font-medium text-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <span className="w-5 shrink-0 text-right text-xs font-semibold tabular-nums text-[var(--accent-link)]">
              {chapterShortLabel(ch)}
            </span>
            <span className="min-w-0 flex-1">
              {chapterDisplayTitle(ch)}
            </span>
            <ChapterProgressLabel book={book.slug} chapter={ch.n} />
          </Link>
        </ChapterContextMenu>
        {isCurrent && sections.length > 0 && (
          <ul className="mb-1 ml-7 flex flex-col gap-0.5 border-l pl-2.5">
            {sections.map((s) => (
              <li key={s.id}>
                <ContextMenu>
                  <ContextMenuTrigger asChild>
                    <button
                      type="button"
                      onClick={() => jumpToSection(s.id)}
                      className="group flex w-full items-baseline gap-1.5 rounded-md px-2 py-1.5 text-left text-[0.8rem] leading-5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    >
                      <CornerDownRight className="size-3 shrink-0 translate-y-0.5 opacity-0 transition-opacity group-hover:opacity-100" />
                      <span className="min-w-0">{s.label}</span>
                    </button>
                  </ContextMenuTrigger>
                  <ContextMenuContent>
                    <ContextMenuItem onSelect={() => setProgressToSection(s.id)}>
                      <LocateFixed /> Set progress to this section
                    </ContextMenuItem>
                  </ContextMenuContent>
                </ContextMenu>
              </li>
            ))}
          </ul>
        )}
      </li>
    );
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        className={cn(
          "inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[0.8rem] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
          triggerClassName,
        )}
        aria-label="Table of contents"
      >
        <List className="size-4" />
        <span className="hidden sm:inline">Contents</span>
      </SheetTrigger>
      <SheetContent side="left" className="w-full max-w-sm p-0 sm:max-w-sm">
        <SheetHeader className="border-b px-5 py-4">
          <SheetTitle className="text-base">{book.title}</SheetTitle>
        </SheetHeader>
        <ScrollArea className="h-[calc(100dvh-4rem)]">
          <nav className="px-3 py-3">
            <div className="mb-3 flex flex-col gap-0.5">
              <Link
                href="/read"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <Library className="size-4" /> Library
              </Link>
              <Link
                href={`/read/${book.slug}`}
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <Home className="size-4" /> Book home
              </Link>
              <Link
                href={`/read/${book.slug}/cheatsheet`}
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <NotebookPen className="size-4" /> Cheatsheet
              </Link>
            </div>

            <p className="px-3 pb-3 text-[11px] leading-4 text-muted-foreground">
              Right-click a chapter to fix its reading progress.
            </p>

            {book.parts?.length ? (
              book.parts.map((part) => (
                <div key={part.roman} className="mb-4">
                  <p className="px-3 pb-1.5 pt-2 text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--accent-link)]">
                    Part {part.roman} · {part.name}
                  </p>
                  <ul className="flex flex-col gap-0.5">
                    {part.chapters.map((n) => {
                      const ch = book.chapters.find((c) => c.n === n);
                      return ch ? <ChapterRow key={n} ch={ch} /> : null;
                    })}
                  </ul>
                </div>
              ))
            ) : (
              <ul className="flex flex-col gap-0.5">
                {book.chapters.map((ch) => (
                  <ChapterRow key={ch.n} ch={ch} />
                ))}
              </ul>
            )}

            <div className="mt-2 border-t px-3 pt-3">
              <button
                type="button"
                onClick={() => {
                  if (
                    window.confirm(
                      `Reset reading progress for all of “${book.title}”?`,
                    )
                  ) {
                    clearAllProgress(
                      book.slug,
                      book.chapters.map((c) => c.n),
                    );
                  }
                }}
                className="text-xs text-muted-foreground underline decoration-dotted underline-offset-4 transition-colors hover:text-destructive"
              >
                Reset this book&apos;s reading progress
              </button>
            </div>
          </nav>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
