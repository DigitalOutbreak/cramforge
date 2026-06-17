"use client";

import { useCallback, useSyncExternalStore } from "react";

export const HIGHLIGHT_COLORS = ["yellow", "green", "blue", "pink"] as const;
export type HighlightColor = (typeof HIGHLIGHT_COLORS)[number];

export type BookHighlight = {
  id: string;
  book: string;
  chapter: number;
  color: HighlightColor;
  exact: string;
  prefix: string;
  suffix: string;
  note?: string;
  createdAt: number;
};

const EVENT = "book-highlights";
const CONTEXT = 32;
const EMPTY: BookHighlight[] = [];

function key(slug: string, chapter: number) {
  return `book-highlights:${slug}:ch${chapter}`;
}

export function readHighlights(slug: string, chapter: number): BookHighlight[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(key(slug, chapter));
    const parsed = raw ? JSON.parse(raw) : null;
    if (!Array.isArray(parsed)) return [];
    return (parsed as BookHighlight[]).map((h) => ({ ...h, book: h.book ?? slug }));
  } catch {
    return [];
  }
}

function write(slug: string, chapter: number, highlights: BookHighlight[]) {
  try {
    window.localStorage.setItem(key(slug, chapter), JSON.stringify(highlights));
    window.dispatchEvent(new CustomEvent(EVENT));
  } catch {}
}

export function addHighlight(
  highlight: Omit<BookHighlight, "id" | "createdAt">,
): BookHighlight {
  const full: BookHighlight = {
    ...highlight,
    id: `hl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: Date.now(),
  };
  write(highlight.book, highlight.chapter, [
    ...readHighlights(highlight.book, highlight.chapter),
    full,
  ]);
  return full;
}

export function updateHighlight(
  slug: string,
  chapter: number,
  id: string,
  patch: Partial<Pick<BookHighlight, "color" | "note">>,
) {
  write(
    slug,
    chapter,
    readHighlights(slug, chapter).map((h) =>
      h.id === id ? { ...h, ...patch } : h,
    ),
  );
}

export function removeHighlight(slug: string, chapter: number, id: string) {
  write(
    slug,
    chapter,
    readHighlights(slug, chapter).filter((h) => h.id !== id),
  );
}

function subscribe(callback: () => void) {
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

export function useHighlights(
  slug: string | null,
  chapter: number | null,
): BookHighlight[] {
  const getSnapshot = useCallback(() => {
    if (chapter === null || slug === null) return null;
    try {
      return window.localStorage.getItem(key(slug, chapter));
    } catch {
      return null;
    }
  }, [slug, chapter]);

  const raw = useSyncExternalStore(subscribe, getSnapshot, () => null);

  if (!raw || slug === null) return EMPTY;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? (parsed as BookHighlight[]).map((h) => ({ ...h, book: h.book ?? slug }))
      : EMPTY;
  } catch {
    return EMPTY;
  }
}

export type TextMap = {
  text: string;
  nodes: Array<{ node: Text; start: number }>;
};

export function buildTextMap(root: Element): TextMap {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: TextMap["nodes"] = [];
  let text = "";
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    nodes.push({ node: n as Text, start: text.length });
    text += (n as Text).data;
  }
  return { text, nodes };
}

function positionToDom(
  map: TextMap,
  offset: number,
): { node: Text; offset: number } | null {
  let lo = 0;
  let hi = map.nodes.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const entry = map.nodes[mid];
    const end = entry.start + entry.node.data.length;
    if (offset < entry.start) hi = mid - 1;
    else if (offset > end) lo = mid + 1;
    else return { node: entry.node, offset: offset - entry.start };
  }
  return null;
}

export function quoteToRange(
  map: TextMap,
  quote: Pick<BookHighlight, "exact" | "prefix" | "suffix">,
): Range | null {
  const { text } = map;
  let start = -1;

  const withContext = quote.prefix + quote.exact + quote.suffix;
  const contextAt = text.indexOf(withContext);
  if (contextAt !== -1) {
    start = contextAt + quote.prefix.length;
  } else {
    const prefixed = text.indexOf(quote.prefix + quote.exact);
    if (prefixed !== -1) start = prefixed + quote.prefix.length;
    else start = text.indexOf(quote.exact);
  }

  if (start === -1) return null;

  const from = positionToDom(map, start);
  const to = positionToDom(map, start + quote.exact.length);
  if (!from || !to) return null;

  const range = document.createRange();
  range.setStart(from.node, from.offset);
  range.setEnd(to.node, to.offset);
  return range;
}

export function rangeToQuote(
  root: Element,
  map: TextMap,
  range: Range,
): Pick<BookHighlight, "exact" | "prefix" | "suffix"> | null {
  const probe = document.createRange();
  probe.selectNodeContents(root);
  probe.setEnd(range.startContainer, range.startOffset);
  const start = probe.toString().length;
  probe.setEnd(range.endContainer, range.endOffset);
  const end = probe.toString().length;

  if (end <= start) return null;

  return {
    exact: map.text.slice(start, end),
    prefix: map.text.slice(Math.max(0, start - CONTEXT), start),
    suffix: map.text.slice(end, end + CONTEXT),
  };
}
