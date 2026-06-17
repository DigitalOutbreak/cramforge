"use client";

import { useEffect, useRef, useState } from "react";
import {
  HIGHLIGHT_COLORS,
  addHighlight,
  buildTextMap,
  quoteToRange,
  rangeToQuote,
  useHighlights,
  type HighlightColor,
  type TextMap,
} from "@/lib/ddia/highlights";

export const HIGHLIGHT_SWATCHES: Record<HighlightColor, string> = {
  yellow: "#facc15",
  green: "#4ade80",
  blue: "#60a5fa",
  pink: "#f472b6",
};

function supportsHighlightApi() {
  return (
    typeof window !== "undefined" &&
    typeof Highlight !== "undefined" &&
    "highlights" in CSS
  );
}

// ::highlight() rules injected at runtime: the bundled Lightning CSS rejects
// the pseudo-element, so these can't live in globals.css.
const HIGHLIGHT_STYLE_ID = "study-highlight-style";
const HIGHLIGHT_RULES: Record<HighlightColor, string> = {
  yellow: "rgba(250, 204, 21, 0.34)",
  green: "rgba(74, 222, 128, 0.3)",
  blue: "rgba(96, 165, 250, 0.3)",
  pink: "rgba(244, 114, 182, 0.3)",
};
const TOOLBAR_WIDTH = 132;
const COARSE_TOOLBAR_WIDTH = 196;

function ensureHighlightStyles() {
  if (document.getElementById(HIGHLIGHT_STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = HIGHLIGHT_STYLE_ID;
  style.textContent = HIGHLIGHT_COLORS.map(
    (c) => `::highlight(study-${c}) { background-color: ${HIGHLIGHT_RULES[c]}; }`,
  ).join("\n");
  document.head.appendChild(style);
}

/**
 * Paints stored highlights for the current chapter with the CSS Custom
 * Highlight API and shows a color toolbar when book text is selected.
 */
export function Highlighter({ book, chapter }: { book: string; chapter: number }) {
  const highlights = useHighlights(book, chapter);
  const [toolbar, setToolbar] = useState<{ x: number; y: number } | null>(null);
  const mapRef = useRef<TextMap | null>(null);
  const anchoredRef = useRef<Map<string, Range>>(new Map());

  // (re)anchor and paint whenever the stored highlights change
  useEffect(() => {
    if (!supportsHighlightApi()) return;
    const root = document.querySelector(".book-content");
    if (!root) return;

    ensureHighlightStyles();

    const map = buildTextMap(root);
    mapRef.current = map;

    const byColor = new Map<HighlightColor, Range[]>(
      HIGHLIGHT_COLORS.map((c) => [c, []]),
    );
    const anchored = new Map<string, Range>();
    for (const h of highlights) {
      const range = quoteToRange(map, h);
      if (range) {
        byColor.get(h.color)?.push(range);
        anchored.set(h.id, range);
      }
    }
    anchoredRef.current = anchored;

    for (const color of HIGHLIGHT_COLORS) {
      CSS.highlights.set(`study-${color}`, new Highlight(...byColor.get(color)!));
    }

    return () => {
      for (const color of HIGHLIGHT_COLORS) {
        CSS.highlights.delete(`study-${color}`);
      }
    };
  }, [highlights, book, chapter]);

  // selection toolbar
  useEffect(() => {
    function update() {
      requestAnimationFrame(() => {
        const sel = window.getSelection();
        if (!sel || sel.isCollapsed || !sel.rangeCount) {
          setToolbar(null);
          return;
        }
        const range = sel.getRangeAt(0);
        const root = document.querySelector(".book-content");
        if (
          !root ||
          !root.contains(range.commonAncestorContainer) ||
          !range.toString().trim()
        ) {
          setToolbar(null);
          return;
        }
        const rect = range.getBoundingClientRect();
        const toolbarWidth = window.matchMedia("(pointer: coarse)").matches
          ? COARSE_TOOLBAR_WIDTH
          : TOOLBAR_WIDTH;
        setToolbar({
          x: Math.min(
            Math.max(12, rect.left + rect.width / 2 - toolbarWidth / 2),
            window.innerWidth - toolbarWidth - 12,
          ),
          y: Math.max(12, rect.top - 40),
        });
      });
    }

    document.addEventListener("pointerup", update);
    document.addEventListener("keyup", update);
    document.addEventListener("selectionchange", update);
    return () => {
      document.removeEventListener("pointerup", update);
      document.removeEventListener("keyup", update);
      document.removeEventListener("selectionchange", update);
    };
  }, []);

  // jump requests from the highlights panel
  useEffect(() => {
    function onJump(event: Event) {
      const id = (event as CustomEvent<string>).detail;
      const range = anchoredRef.current.get(id);
      const el = range?.startContainer.parentElement;
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
    }

    window.addEventListener("study-jump-highlight", onJump);
    return () => window.removeEventListener("study-jump-highlight", onJump);
  }, []);

  function applyColor(color: HighlightColor) {
    const sel = window.getSelection();
    const root = document.querySelector(".book-content");
    const map = mapRef.current ?? (root ? buildTextMap(root) : null);
    if (!sel || sel.isCollapsed || !sel.rangeCount || !root || !map) return;

    const quote = rangeToQuote(root, map, sel.getRangeAt(0));
    if (!quote) return;

    addHighlight({ book, chapter, color, ...quote });
    sel.removeAllRanges();
    setToolbar(null);
  }

  if (!toolbar) return null;

  return (
    <div
      role="toolbar"
      aria-label="Highlight selection"
      className="fixed z-50 flex w-[132px] items-center justify-center gap-0.5 rounded-full border border-border/70 bg-popover/95 p-1 shadow-[0_10px_30px_rgba(0,0,0,0.24)] backdrop-blur-md [@media(pointer:coarse)]:w-[196px]"
      style={{ left: toolbar.x, top: toolbar.y }}
      onPointerDown={(e) => e.preventDefault()}
      onPointerUp={(e) => e.stopPropagation()}
    >
      {HIGHLIGHT_COLORS.map((color) => (
        <button
          key={color}
          type="button"
          aria-label={`Highlight ${color}`}
          onClick={() => applyColor(color)}
          className="group grid size-7 place-items-center rounded-full transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 [@media(pointer:coarse)]:size-11"
        >
          <span
            className="size-4 rounded-full border border-black/10 shadow-[inset_0_-1px_1px_rgba(0,0,0,0.16)] transition-transform duration-150 ease-out group-hover:scale-105"
            style={{ background: HIGHLIGHT_SWATCHES[color] }}
          />
        </button>
      ))}
    </div>
  );
}
