"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Keyboard,
  PanelRightClose,
  PanelRightOpen,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { PanelImperativeHandle, PanelSize } from "react-resizable-panels";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Button, buttonVariants } from "@/components/ui/button";
import { BookSearch } from "@/components/ddia/book-search";
import { ReadingSettings } from "@/components/ddia/reading-settings";
import { TocSheet } from "@/components/ddia/toc-sheet";
import { CheatsheetContent } from "@/components/ddia/cheatsheet-content";
import { useMediaQuery } from "@/hooks/use-media-query";
import {
  adjacentChapters,
  chapterDisplayTitle,
  chapterLongLabel,
  chapterPath,
  getBook,
  getBookChapter,
} from "@/lib/books/catalog";
import { readProgress, saveProgress } from "@/lib/ddia/progress";
import { cn } from "@/lib/utils";

export function ReaderShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const match = pathname.match(/\/read\/([^/]+)\/(\d+)/);
  const slug = match ? match[1] : null;
  const chapter = match ? Number.parseInt(match[2], 10) : null;
  const book = slug ? getBook(slug) : null;
  const meta = slug && chapter !== null ? getBookChapter(slug, chapter) : null;
  const { prev, next } =
    slug && chapter !== null ? adjacentChapters(slug, chapter) : { prev: null, next: null };
  const prevHref = slug && prev ? chapterPath(slug, prev.n) : null;
  const nextHref = slug && next ? chapterPath(slug, next.n) : null;

  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const panelRef = useRef<PanelImperativeHandle | null>(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [animating, setAnimating] = useState(false);
  const [scrollPct, setScrollPct] = useState(0);
  const [tocOpen, setTocOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const bookRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  // restore the saved reading position when the chapter changes (top if new);
  // a #hash target (search result, cross-reference) wins over saved progress
  useEffect(() => {
    const el = bookRef.current;
    if (!el || chapter === null || !slug) return;

    const hash = decodeURIComponent(window.location.hash.replace(/^#/, ""));
    const target = hash ? document.getElementById(hash) : null;
    if (target) {
      target.scrollIntoView({ block: "start" });
      return;
    }

    const saved = slug ? readProgress(slug, chapter) : null;
    el.scrollTo({ top: saved?.scrollTop ?? 0 });
  }, [slug, chapter, isDesktop]);

  // track scroll progress: live bar + persisted per-chapter position
  useEffect(() => {
    const el = bookRef.current;
    if (!el || chapter === null || !slug) return;

    let frame = 0;
    let lastSave = 0;
    const measure = () => {
      frame = 0;
      const scrollable = el.scrollHeight - el.clientHeight;
      const pct =
        scrollable <= 0
          ? 1
          : Math.min(1, (el.scrollTop + el.clientHeight * 0.1) / scrollable);
      setScrollPct(pct);
      const now = Date.now();
      if (now - lastSave > 500) {
        lastSave = now;
        saveProgress(slug, chapter, Math.round(el.scrollTop), pct);
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    const persistNow = () => {
      const scrollable = el.scrollHeight - el.clientHeight;
      const pct =
        scrollable <= 0
          ? 1
          : Math.min(1, (el.scrollTop + el.clientHeight * 0.1) / scrollable);
      saveProgress(slug, chapter, Math.round(el.scrollTop), pct);
    };

    // initial paint of the bar after the position restore effect runs
    frame = requestAnimationFrame(measure);

    el.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", persistNow);
    return () => {
      el.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", persistNow);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [slug, chapter, isDesktop]);

  const ProgressBar = chapter !== null ? (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-border/60"
    >
      <div
        className="h-full origin-left bg-[var(--accent-link,theme(colors.teal.600))] transition-transform duration-150 ease-out"
        style={{ transform: `scaleX(${scrollPct})` }}
      />
    </div>
  ) : null;

  const togglePanel = () => {
    const p = panelRef.current;
    if (!p) return;
    // Turn on the CSS transition first, wait two frames so it's applied,
    // then change the size so flex-grow/flex-basis animate. Drag stays instant.
    setAnimating(true);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (p.isCollapsed()) p.expand();
        else p.collapse();
        window.setTimeout(() => setAnimating(false), 320);
      }),
    );
  };

  // keyboard shortcuts: ←/→ chapters, t TOC, c cheatsheet, ? help
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (
        t &&
        (t.tagName === "INPUT" ||
          t.tagName === "TEXTAREA" ||
          t.tagName === "SELECT" ||
          t.isContentEditable)
      ) {
        return;
      }

      switch (e.key) {
        case "ArrowLeft":
          if (prevHref) {
            e.preventDefault();
            router.push(prevHref);
          }
          break;
        case "ArrowRight":
          if (nextHref) {
            e.preventDefault();
            router.push(nextHref);
          }
          break;
        case "t":
          setTocOpen((v) => !v);
          break;
        case "c":
          if (isDesktop) togglePanel();
          else setSheetOpen((v) => !v);
          break;
        case "?":
          setHelpOpen((v) => !v);
          break;
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [prevHref, nextHref, isDesktop, router]);

  const shortcuts: Array<[string, string]> = [
    ["←  /  →", "Previous / next chapter"],
    ["t", "Table of contents"],
    ["c", "Toggle cheatsheet"],
    ["?", "This help"],
  ];

  const HelpDialog = (
    <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Keyboard className="size-4" /> Keyboard shortcuts
          </DialogTitle>
        </DialogHeader>
        <dl className="space-y-2.5">
          {shortcuts.map(([keys, what]) => (
            <div key={keys} className="flex items-center justify-between gap-4">
              <dd className="text-sm text-muted-foreground">{what}</dd>
              <dt className="rounded-md border bg-muted px-2 py-0.5 font-mono text-xs">
                {keys}
              </dt>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  );

  const iconBtn = buttonVariants({ variant: "ghost", size: "icon" });
  const Nav = (
    <>
      <Link
        href="/read"
        className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "gap-1.5 px-2")}
        aria-label="Back to the library"
      >
        <ArrowLeft className="size-4" />
        <span className="hidden sm:inline">Library</span>
      </Link>
      {book && <TocSheet book={book} open={tocOpen} onOpenChange={setTocOpen} />}
      {HelpDialog}
      <div className="mx-1 flex items-center gap-1">
        {prevHref ? (
          <Link href={prevHref} className={iconBtn} aria-label="Previous chapter">
            <ChevronLeft className="size-5" />
          </Link>
        ) : (
          <span className={cn(iconBtn, "pointer-events-none opacity-40")} aria-hidden>
            <ChevronLeft className="size-5" />
          </span>
        )}
        {nextHref ? (
          <Link href={nextHref} className={iconBtn} aria-label="Next chapter">
            <ChevronRight className="size-5" />
          </Link>
        ) : (
          <span className={cn(iconBtn, "pointer-events-none opacity-40")} aria-hidden>
            <ChevronRight className="size-5" />
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1 truncate text-sm font-medium tracking-[-0.01em]">
        {meta && (
          <>
            <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
              {chapterLongLabel(meta)}
            </span>
            <span className="mx-1.5 text-muted-foreground">·</span>
            {chapterDisplayTitle(meta)}
          </>
        )}
      </div>
      {slug && <BookSearch book={slug} currentChapter={chapter} />}
      <ReadingSettings />
    </>
  );

  if (isDesktop) {
    return (
      <div className="flex h-[100dvh] min-w-0 flex-col overflow-x-hidden">
        <header className="relative flex h-12 min-w-0 shrink-0 items-center gap-1 border-b bg-background/80 px-3 backdrop-blur-md">
          {Nav}
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5"
            onClick={togglePanel}
          >
            {panelOpen ? (
              <PanelRightClose className="size-4" />
            ) : (
              <PanelRightOpen className="size-4" />
            )}
            <span className="hidden md:inline">Cheatsheet</span>
          </Button>
          {ProgressBar}
        </header>

        <ResizablePanelGroup
          orientation="horizontal"
          className={cn("min-h-0 min-w-0 flex-1 overflow-hidden", animating && "cheat-anim")}
        >
          <ResizablePanel defaultSize={62} minSize={38} className="min-w-0">
            <div
              ref={bookRef}
              className="h-full min-w-0 overflow-x-hidden overflow-y-auto px-6 lg:px-10"
            >
              {children}
            </div>
          </ResizablePanel>
          <ResizableHandle withHandle />
          <ResizablePanel
            panelRef={panelRef}
            collapsible
            collapsedSize={0}
            minSize={22}
            defaultSize={38}
            onResize={(size: PanelSize) => setPanelOpen(size.asPercentage > 1)}
            className="bg-card"
          >
            <CheatsheetContent book={slug} chapter={chapter} />
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>
    );
  }

  // ----- Mobile: book full-width + Sheet drawer -----
  return (
    <div className="flex h-[100dvh] min-w-0 flex-col overflow-x-hidden">
      <header className="relative flex h-12 min-w-0 shrink-0 items-center gap-1 border-b bg-background/80 px-2 backdrop-blur-md">
        {Nav}
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetTrigger
            className={cn(iconBtn)}
            aria-label="Open cheatsheet"
          >
            <BookOpen className="size-5" />
          </SheetTrigger>
          <SheetContent
            side="right"
            className="data-[side=right]:w-full data-[side=right]:max-w-none p-0 sm:data-[side=right]:max-w-md"
          >
            <SheetHeader className="sr-only">
              <SheetTitle>Cheatsheet</SheetTitle>
            </SheetHeader>
            <div className="h-full pt-6">
              <CheatsheetContent book={slug} chapter={chapter} />
            </div>
          </SheetContent>
        </Sheet>
        {ProgressBar}
      </header>
      <div
        ref={bookRef}
        className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto px-4"
      >
        {children}
      </div>
    </div>
  );
}
