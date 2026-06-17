"use client";

import { useEffect, useState } from "react";
import { Check, Settings2 } from "lucide-react";
import { useTheme } from "next-themes";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import {
  useReadingPrefs,
  FONT_STACKS,
  FONT_LABELS,
  type FontKey,
  type SizeChoice,
} from "@/components/ddia/reading-prefs";
import { cn } from "@/lib/utils";

const THEMES: { key: string; label: string; bg: string; fg: string }[] = [
  { key: "dark", label: "Dark", bg: "#0b0b0f", fg: "#f1ede5" },
  { key: "night", label: "Night", bg: "#16130f", fg: "#d9cdb8" },
  { key: "ayu", label: "Ayu", bg: "#0b0e14", fg: "#e6b450" },
  { key: "tokyo", label: "Tokyo", bg: "#1a1b26", fg: "#7aa2f7" },
  { key: "github", label: "GitHub", bg: "#0d1117", fg: "#58a6ff" },
  { key: "vscode", label: "VS Code", bg: "#1e1e1e", fg: "#569cd6" },
  { key: "onedark", label: "One Dark", bg: "#282c34", fg: "#61afef" },
  { key: "nord", label: "Nord", bg: "#2e3440", fg: "#88c0d0" },
  { key: "gray", label: "Dim", bg: "#3a4049", fg: "#cdd2d8" },
  { key: "light", label: "Paper", bg: "#f7f4ee", fg: "#3a3f49" },
  { key: "sepia", label: "Sepia", bg: "#efe3cd", fg: "#4a3a28" },
  { key: "solarized", label: "Solar", bg: "#fdf6e3", fg: "#586e75" },
  { key: "contrast", label: "Contrast", bg: "#f7f7f7", fg: "#161616" },
];

const SIZES: SizeChoice[] = ["s", "m", "l", "xl"];
const HEADING_FONTS: FontKey[] = ["inter", "serif", "mono"];
const BODY_FONTS: FontKey[] = ["inter", "serif", "sans"];

function Segmented<T extends string>({
  options,
  value,
  onChange,
  preview,
}: {
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
  preview?: (v: T) => React.CSSProperties | undefined;
}) {
  return (
    <div className="flex items-center gap-0.5 rounded-md border p-0.5">
      {options.map((o) => (
        <button
          key={o}
          onClick={() => onChange(o)}
          style={preview?.(o)}
          className={cn(
            "rounded px-2.5 py-1 text-xs font-medium transition-colors",
            value === o
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted",
          )}
        >
          {o.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

export function ReadingSettings() {
  const { theme, setTheme } = useTheme();
  const {
    headingFont,
    bodyFont,
    size,
    presentation,
    setHeadingFont,
    setBodyFont,
    setSize,
    setPresentation,
  } = useReadingPrefs();
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  return (
    <Popover>
      <PopoverTrigger
        className="inline-flex size-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        aria-label="Reading settings"
      >
        <Settings2 className="size-5" />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80">
        <div className="space-y-4">
          <div>
            <p className="mb-2 text-[0.7rem] font-semibold uppercase tracking-wider text-muted-foreground">
              Color theme
            </p>
            <div className="grid grid-cols-4 gap-1.5">
              {THEMES.map((t) => {
                const active = mounted && theme === t.key;
                return (
                  <button
                    key={t.key}
                    onClick={() => setTheme(t.key)}
                    className={cn(
                      "flex flex-col items-center gap-1 rounded-md p-1.5 transition-colors hover:bg-muted",
                      active && "bg-muted",
                    )}
                    title={t.key === "contrast" ? "High contrast" : t.label}
                  >
                    <span
                      className={cn(
                        "relative grid size-8 place-items-center rounded-full border text-xs font-semibold ring-offset-background",
                        active ? "ring-2 ring-ring ring-offset-2" : "border-border",
                      )}
                      style={{ background: t.bg, color: t.fg }}
                    >
                      A
                      {active && (
                        <Check
                          className="absolute -right-1 -top-1 size-3.5 rounded-full bg-primary p-0.5 text-primary-foreground"
                          strokeWidth={3}
                        />
                      )}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      {t.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <Separator />

          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium">Text size</span>
            <Segmented options={SIZES} value={size} onChange={setSize} />
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium">Heading font</span>
            <Segmented
              options={HEADING_FONTS}
              value={headingFont}
              onChange={setHeadingFont}
              preview={(f) => ({ fontFamily: FONT_STACKS[f] })}
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium">Body font</span>
            <Segmented
              options={BODY_FONTS}
              value={bodyFont}
              onChange={setBodyFont}
              preview={(f) => ({ fontFamily: FONT_STACKS[f] })}
            />
          </div>

          <Separator />

          <div className="flex items-center justify-between gap-3">
            <span className="flex flex-col">
              <span className="text-sm font-medium">Presentation</span>
              <span className="text-[11px] text-muted-foreground">
                Bigger text for streaming
              </span>
            </span>
            <Segmented
              options={["off", "on"] as const}
              value={presentation ? "on" : "off"}
              onChange={(v) => setPresentation(v === "on")}
            />
          </div>

          <p className="text-[11px] leading-snug text-muted-foreground">
            {FONT_LABELS[headingFont]} headings · {FONT_LABELS[bodyFont]} body
          </p>
        </div>
      </PopoverContent>
    </Popover>
  );
}
