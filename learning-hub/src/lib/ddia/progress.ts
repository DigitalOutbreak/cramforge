"use client";

import { useCallback, useSyncExternalStore } from "react";

export type ChapterProgress = {
  scrollTop: number;
  pct: number;
  updatedAt: number;
};

const EVENT = "book-progress";

function key(slug: string, chapter: number) {
  return `book-progress:${slug}:ch${chapter}`;
}

export function readProgress(
  slug: string,
  chapter: number,
): ChapterProgress | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key(slug, chapter));
    const parsed = raw ? JSON.parse(raw) : null;
    if (
      parsed &&
      typeof parsed.scrollTop === "number" &&
      typeof parsed.pct === "number"
    ) {
      return parsed as ChapterProgress;
    }
  } catch {}
  return null;
}

export function saveProgress(
  slug: string,
  chapter: number,
  scrollTop: number,
  pct: number,
) {
  try {
    const prev = readProgress(slug, chapter);
    const next: ChapterProgress = {
      scrollTop,
      pct: Math.max(prev?.pct ?? 0, Math.min(1, pct)),
      updatedAt: Date.now(),
    };
    window.localStorage.setItem(key(slug, chapter), JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(EVENT));
  } catch {}
}

export function overrideProgress(
  slug: string,
  chapter: number,
  scrollTop: number,
  pct: number,
) {
  try {
    const next: ChapterProgress = {
      scrollTop,
      pct: Math.max(0, Math.min(1, pct)),
      updatedAt: Date.now(),
    };
    window.localStorage.setItem(key(slug, chapter), JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(EVENT));
  } catch {}
}

export function clearProgress(slug: string, chapter: number) {
  try {
    window.localStorage.removeItem(key(slug, chapter));
    window.dispatchEvent(new CustomEvent(EVENT));
  } catch {}
}

export function clearAllProgress(slug: string, chapterNumbers: number[]) {
  try {
    for (const n of chapterNumbers) {
      window.localStorage.removeItem(key(slug, n));
    }
    window.dispatchEvent(new CustomEvent(EVENT));
  } catch {}
}

export function markBookFinished(slug: string, chapterNumbers: number[]) {
  try {
    const updatedAt = Date.now();
    for (const n of chapterNumbers) {
      const prev = readProgress(slug, n);
      const next: ChapterProgress = {
        scrollTop: prev?.scrollTop ?? 0,
        pct: 1,
        updatedAt,
      };
      window.localStorage.setItem(key(slug, n), JSON.stringify(next));
    }
    window.dispatchEvent(new CustomEvent(EVENT));
  } catch {}
}

export function isComplete(progress: ChapterProgress | null) {
  return Boolean(progress && progress.pct >= 0.97);
}

export function lastReadChapter(
  slug: string,
  chapterNumbers: number[],
): { chapter: number; progress: ChapterProgress } | null {
  let best: { chapter: number; progress: ChapterProgress } | null = null;
  for (const n of chapterNumbers) {
    const progress = readProgress(slug, n);
    if (progress && (!best || progress.updatedAt > best.progress.updatedAt)) {
      best = { chapter: n, progress };
    }
  }
  return best;
}

export function bookProgress(slug: string, chapterNumbers: number[]) {
  let finished = 0;
  let sum = 0;
  let started = false;
  let updatedAt = 0;
  for (const n of chapterNumbers) {
    const p = readProgress(slug, n);
    if (p) {
      started = true;
      sum += p.pct;
      updatedAt = Math.max(updatedAt, p.updatedAt);
      if (isComplete(p)) finished++;
    }
  }
  return {
    started,
    finished,
    total: chapterNumbers.length,
    pct: chapterNumbers.length ? sum / chapterNumbers.length : 0,
    updatedAt,
  };
}

function subscribe(callback: () => void) {
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

export function subscribeProgress(callback: () => void) {
  return subscribe(callback);
}

export function useChapterProgress(slug: string | null, chapter: number | null) {
  const getSnapshot = useCallback(() => {
    if (chapter === null || slug === null) return null;
    try {
      return window.localStorage.getItem(key(slug, chapter));
    } catch {
      return null;
    }
  }, [slug, chapter]);

  const raw = useSyncExternalStore(subscribe, getSnapshot, () => null);

  if (!raw) return null;
  try {
    return JSON.parse(raw) as ChapterProgress;
  } catch {
    return null;
  }
}
