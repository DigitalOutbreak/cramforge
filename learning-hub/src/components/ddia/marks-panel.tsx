"use client";

import { useState } from "react";
import { CornerDownLeft, Trash2 } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { HIGHLIGHT_SWATCHES } from "@/components/ddia/highlighter";
import {
  HIGHLIGHT_COLORS,
  removeHighlight,
  updateHighlight,
  useHighlights,
  type BookHighlight,
} from "@/lib/ddia/highlights";
import { cn } from "@/lib/utils";

function jumpToHighlight(id: string) {
  window.dispatchEvent(new CustomEvent("study-jump-highlight", { detail: id }));
}

function MarkCard({ highlight }: { highlight: BookHighlight }) {
  const [note, setNote] = useState(highlight.note ?? "");

  function saveNote() {
    if (note !== (highlight.note ?? "")) {
      updateHighlight(highlight.book, highlight.chapter, highlight.id, {
        note: note.trim() || undefined,
      });
    }
  }

  return (
    <div className="rounded-lg border bg-muted/30 p-3">
      <div className="flex items-start gap-2.5">
        <div className="mt-1 flex shrink-0 flex-col gap-1">
          {HIGHLIGHT_COLORS.map((color) => (
            <button
              key={color}
              type="button"
              aria-label={`Recolor ${color}`}
              onClick={() =>
                updateHighlight(highlight.book, highlight.chapter, highlight.id, { color })
              }
              className={cn(
                "size-3.5 rounded-full border border-black/10 transition-transform hover:scale-110",
                color === highlight.color
                  ? "ring-2 ring-ring ring-offset-1 ring-offset-background"
                  : "opacity-40 hover:opacity-100",
              )}
              style={{ background: HIGHLIGHT_SWATCHES[color] }}
            />
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => jumpToHighlight(highlight.id)}
            className="group block w-full text-left"
            title="Jump to highlight"
          >
            <blockquote className="rounded-lg border border-border/70 bg-muted/25 px-3 py-2 text-sm leading-relaxed transition-colors group-hover:bg-muted/45">
              <span className="mb-1.5 flex items-center gap-1.5">
                <span
                  aria-hidden
                  className="size-2.5 rounded-full border border-black/10"
                  style={{ background: HIGHLIGHT_SWATCHES[highlight.color] }}
                />
                <span className="font-mono text-[0.65rem] uppercase tracking-[0.1em] text-muted-foreground">
                  Mark
                </span>
              </span>
              <span className="line-clamp-4">{highlight.exact}</span>
            </blockquote>
            <span className="mt-1 inline-flex items-center gap-1 text-[0.7rem] text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
              <CornerDownLeft className="size-3" /> jump to text
            </span>
          </button>
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onBlur={saveNote}
            placeholder="Add a note…"
            className="mt-2 min-h-9 resize-none border-dashed bg-transparent text-sm"
            rows={note ? 3 : 1}
          />
        </div>
        <button
          type="button"
          aria-label="Delete highlight"
          onClick={() => removeHighlight(highlight.book, highlight.chapter, highlight.id)}
          className="shrink-0 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 className="size-4" />
        </button>
      </div>
    </div>
  );
}

export function MarksPanel({ book, chapter }: { book: string | null; chapter: number | null }) {
  const highlights = useHighlights(book, chapter);

  if (!chapter) {
    return (
      <p className="text-sm text-muted-foreground">
        Open a chapter to see its highlights and notes.
      </p>
    );
  }

  if (!highlights.length) {
    return (
      <div className="rounded-lg border border-dashed p-4 text-sm leading-relaxed text-muted-foreground">
        No highlights in this chapter yet. Select some text in the book and
        pick a color — your highlights and margin notes will collect here.
      </div>
    );
  }

  return (
    <div className="space-y-2.5 pb-10">
      <p className="text-[0.7rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
        {highlights.length} highlight{highlights.length === 1 ? "" : "s"} ·{" "}
        {highlights.filter((h) => h.note).length} noted
      </p>
      {highlights.map((h) => (
        <MarkCard key={h.id} highlight={h} />
      ))}
    </div>
  );
}
