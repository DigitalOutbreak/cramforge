"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import type { PDFDocumentProxy } from "pdfjs-dist";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Contrast,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ReadingSettings } from "@/components/ddia/reading-settings";
import { getPdfBook } from "@/lib/books/pdf-books";
import { cn } from "@/lib/utils";

const DARK_THEMES = new Set([
  "dark",
  "ayu",
  "tokyo",
  "github",
  "vscode",
  "onedark",
  "nord",
  "gray",
]);

// --------------------------------------------------------- progress storage
export type PdfProgress = { page: number; pages: number; updatedAt: number };

const EVENT = "study-pdf-progress";

function progressKey(slug: string) {
  return `pdf-progress:${slug}`;
}

export function readPdfProgress(slug: string): PdfProgress | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(progressKey(slug));
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed.page === "number" ? parsed : null;
  } catch {
    return null;
  }
}

function savePdfProgress(slug: string, page: number, pages: number) {
  try {
    window.localStorage.setItem(
      progressKey(slug),
      JSON.stringify({ page, pages, updatedAt: Date.now() } satisfies PdfProgress),
    );
    window.dispatchEvent(new CustomEvent(EVENT));
  } catch {}
}

/** "p. 214 · 31%" badge for curriculum rows. */
export function PdfProgressBadge({ slug }: { slug: string }) {
  const snapshot = useSyncExternalStore(
    (cb) => {
      window.addEventListener(EVENT, cb);
      window.addEventListener("storage", cb);
      return () => {
        window.removeEventListener(EVENT, cb);
        window.removeEventListener("storage", cb);
      };
    },
    () => {
      const p = readPdfProgress(slug);
      return p && p.page > 1
        ? `p. ${p.page} · ${Math.round((p.page / p.pages) * 100)}%`
        : "";
    },
    () => "",
  );

  if (!snapshot) return null;
  return (
    <span className="shrink-0 text-[0.7rem] tabular-nums text-muted-foreground">
      {snapshot}
    </span>
  );
}

// ------------------------------------------------------------------- viewer
export function PdfReader({ slug }: { slug: string }) {
  const meta = getPdfBook(slug);
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [pages, setPages] = useState(0);
  const [page, setPage] = useState(1);
  const [pageInput, setPageInput] = useState("1");
  const [invertOverride, setInvertOverride] = useState<boolean | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const renderTaskRef = useRef<{ cancel: () => void } | null>(null);
  const { theme } = useTheme();
  const invert = invertOverride ?? DARK_THEMES.has(theme ?? "dark");

  // load the document
  useEffect(() => {
    if (!meta) return;
    let cancelled = false;

    (async () => {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        "pdfjs-dist/build/pdf.worker.min.mjs",
        import.meta.url,
      ).toString();
      const loaded = await pdfjs.getDocument({ url: meta.file }).promise;
      if (cancelled) return;
      setDoc(loaded);
      setPages(loaded.numPages);
      const saved = readPdfProgress(slug);
      if (saved && saved.page >= 1 && saved.page <= loaded.numPages) {
        setPage(saved.page);
        setPageInput(String(saved.page));
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  // render the current page, sized to the container width
  const renderPage = useCallback(async () => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!doc || !canvas || !container) return;

    renderTaskRef.current?.cancel();
    const pdfPage = await doc.getPage(page);
    const base = pdfPage.getViewport({ scale: 1 });
    const width = Math.min(container.clientWidth, 920);
    const scale = width / base.width;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const viewport = pdfPage.getViewport({ scale: scale * dpr });

    canvas.width = viewport.width;
    canvas.height = viewport.height;
    canvas.style.width = `${viewport.width / dpr}px`;
    canvas.style.height = `${viewport.height / dpr}px`;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const task = pdfPage.render({ canvasContext: ctx, canvas, viewport });
    renderTaskRef.current = task;
    try {
      await task.promise;
    } catch {
      // cancelled mid-render; a newer render owns the canvas
    }
  }, [doc, page]);

  useEffect(() => {
    renderPage();
  }, [renderPage]);

  // re-render on container resize
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver(() => renderPage());
    observer.observe(container);
    return () => observer.disconnect();
  }, [renderPage]);

  const goTo = useCallback(
    (next: number) => {
      if (!pages) return;
      const clamped = Math.max(1, Math.min(pages, next));
      setPage(clamped);
      setPageInput(String(clamped));
      savePdfProgress(slug, clamped, pages);
      containerRef.current?.scrollTo({ top: 0 });
    },
    [pages, slug],
  );

  // keyboard nav
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      if (e.key === "ArrowLeft") goTo(page - 1);
      if (e.key === "ArrowRight") goTo(page + 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goTo, page]);

  if (!meta) return null;

  const iconBtn = buttonVariants({ variant: "ghost", size: "icon" });

  return (
    <div className="flex h-[100dvh] flex-col">
      <header className="relative flex h-12 shrink-0 items-center gap-1 border-b bg-background/80 px-3 backdrop-blur-md">
        <Link
          href="/read"
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "gap-1.5 px-2")}
        >
          <ArrowLeft className="size-4" />
          <span className="hidden sm:inline">Library</span>
        </Link>
        <div className="mx-1 flex items-center gap-1">
          <button
            type="button"
            className={cn(iconBtn, page <= 1 && "pointer-events-none opacity-40")}
            aria-label="Previous page"
            onClick={() => goTo(page - 1)}
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            type="button"
            className={cn(iconBtn, page >= pages && "pointer-events-none opacity-40")}
            aria-label="Next page"
            onClick={() => goTo(page + 1)}
          >
            <ChevronRight className="size-5" />
          </button>
        </div>
        <div className="min-w-0 flex-1 truncate text-sm font-medium tracking-[-0.01em]">
          {meta.title}
        </div>
        <form
          className="flex items-center gap-1 text-xs tabular-nums text-muted-foreground"
          onSubmit={(e) => {
            e.preventDefault();
            const n = Number.parseInt(pageInput, 10);
            if (Number.isInteger(n)) goTo(n);
          }}
        >
          <input
            value={pageInput}
            onChange={(e) => setPageInput(e.target.value)}
            className="h-7 w-12 rounded-md border bg-background px-1 text-center text-xs"
            aria-label="Page number"
          />
          <span>/ {pages || "…"}</span>
        </form>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Toggle page inversion"
          aria-pressed={invert}
          onClick={() => setInvertOverride(!invert)}
          className={cn(invert && "text-[var(--accent-link)]")}
        >
          <Contrast className="size-5" />
        </Button>
        <ReadingSettings />
        {pages > 0 && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-border/60"
          >
            <div
              className="h-full origin-left bg-[var(--accent-link,theme(colors.teal.600))]"
              style={{ transform: `scaleX(${page / pages})` }}
            />
          </div>
        )}
      </header>

      <div
        ref={containerRef}
        className="min-h-0 flex-1 overflow-y-auto px-4 py-6"
      >
        <canvas
          ref={canvasRef}
          className="mx-auto rounded-lg shadow-lg"
          style={
            invert
              ? { filter: "invert(0.93) hue-rotate(180deg) contrast(0.95)" }
              : undefined
          }
        />
      </div>
    </div>
  );
}
