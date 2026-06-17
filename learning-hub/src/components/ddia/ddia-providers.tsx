"use client";

import { ThemeProvider } from "next-themes";
import { ReadingPrefsProvider } from "@/components/ddia/reading-prefs";

// Reader theme names map to namespaced `bk-*` classes. This provider lives in
// the root layout so next-themes can render its pre-paint script reliably.
const BOOK_THEMES = [
  "dark",
  "night",
  "ayu",
  "tokyo",
  "github",
  "vscode",
  "onedark",
  "nord",
  "gray",
  "light",
  "sepia",
  "solarized",
  "contrast",
] as const;

export function DdiaProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem={false}
      enableColorScheme={false}
      themes={[...BOOK_THEMES]}
      value={Object.fromEntries(BOOK_THEMES.map((t) => [t, `bk-${t}`]))}
    >
      <ReadingPrefsProvider>{children}</ReadingPrefsProvider>
    </ThemeProvider>
  );
}
