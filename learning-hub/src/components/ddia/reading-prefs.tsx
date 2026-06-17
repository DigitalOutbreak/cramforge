"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type FontKey = "inter" | "serif" | "sans" | "mono";
export type SizeChoice = "s" | "m" | "l" | "xl";

export const FONT_STACKS: Record<FontKey, string> = {
  inter: "'Inter Tight', ui-sans-serif, system-ui, -apple-system, sans-serif",
  serif:
    "Georgia, 'Iowan Old Style', 'Palatino Linotype', 'Times New Roman', serif",
  sans: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Helvetica, sans-serif",
  mono: "'Geist Mono', ui-monospace, 'SF Mono', Menlo, Consolas, monospace",
};

export const FONT_LABELS: Record<FontKey, string> = {
  inter: "Inter",
  serif: "Serif",
  sans: "Sans",
  mono: "Mono",
};

const SCALE: Record<SizeChoice, number> = { s: 0.9, m: 1, l: 1.13, xl: 1.26 };

type Ctx = {
  headingFont: FontKey;
  bodyFont: FontKey;
  size: SizeChoice;
  presentation: boolean;
  setHeadingFont: (f: FontKey) => void;
  setBodyFont: (f: FontKey) => void;
  setSize: (s: SizeChoice) => void;
  setPresentation: (on: boolean) => void;
};

const ReadingPrefsContext = createContext<Ctx | null>(null);

function isFont(v: unknown): v is FontKey {
  return v === "inter" || v === "serif" || v === "sans" || v === "mono";
}

export function ReadingPrefsProvider({ children }: { children: ReactNode }) {
  const [headingFont, setHeadingState] = useState<FontKey>("inter");
  const [bodyFont, setBodyState] = useState<FontKey>("inter");
  const [size, setSizeState] = useState<SizeChoice>("m");
  const [presentation, setPresentationState] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        const h = localStorage.getItem("study-hfont");
        const b = localStorage.getItem("study-bfont");
        const s = localStorage.getItem("study-size") as SizeChoice | null;
        if (isFont(h)) setHeadingState(h);
        if (isFont(b)) setBodyState(b);
        if (s && s in SCALE) setSizeState(s);
        if (localStorage.getItem("study-present") === "1")
          setPresentationState(true);
      } catch {}
    });

    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const el = document.documentElement;
    el.style.setProperty("--book-heading-font", FONT_STACKS[headingFont]);
    el.style.setProperty("--book-body-font", FONT_STACKS[bodyFont]);
    el.style.setProperty("--reading-scale", String(SCALE[size]));
    if (presentation) el.dataset.presentation = "true";
    else delete el.dataset.presentation;
  }, [headingFont, bodyFont, size, presentation]);

  const setHeadingFont = (f: FontKey) => {
    setHeadingState(f);
    try {
      localStorage.setItem("study-hfont", f);
    } catch {}
  };
  const setBodyFont = (f: FontKey) => {
    setBodyState(f);
    try {
      localStorage.setItem("study-bfont", f);
    } catch {}
  };
  const setSize = (s: SizeChoice) => {
    setSizeState(s);
    try {
      localStorage.setItem("study-size", s);
    } catch {}
  };
  const setPresentation = (on: boolean) => {
    setPresentationState(on);
    try {
      localStorage.setItem("study-present", on ? "1" : "0");
    } catch {}
  };

  return (
    <ReadingPrefsContext.Provider
      value={{
        headingFont,
        bodyFont,
        size,
        presentation,
        setHeadingFont,
        setBodyFont,
        setSize,
        setPresentation,
      }}
    >
      {children}
    </ReadingPrefsContext.Provider>
  );
}

export function useReadingPrefs(): Ctx {
  const ctx = useContext(ReadingPrefsContext);
  if (!ctx)
    throw new Error("useReadingPrefs must be used within ReadingPrefsProvider");
  return ctx;
}
