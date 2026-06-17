"use client";

import { useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CheatsheetContent } from "@/components/ddia/cheatsheet-content";
import { getBook } from "@/lib/books/catalog";

export function CheatsheetBrowser({ book: slug }: { book: string }) {
  const book = getBook(slug);
  const [n, setN] = useState(book?.chapters[0]?.n ?? 1);
  const chapters = book?.chapters ?? [];

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <span className="text-sm font-medium text-muted-foreground">
          Jump to chapter
        </span>
        <Select value={String(n)} onValueChange={(v) => setN(Number(v))}>
          <SelectTrigger className="w-[340px] max-w-full">
            <SelectValue>
              {(value: unknown) => {
                const c = chapters.find((x) => String(x.n) === String(value));
                return c ? `Ch ${c.n}. ${c.title}` : "Select a chapter";
              }}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {chapters.map((c) => (
              <SelectItem key={c.n} value={String(c.n)}>
                Ch {c.n}. {c.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="h-[calc(100dvh-11rem)] overflow-hidden rounded-2xl border bg-card shadow-sm">
        <CheatsheetContent book={slug} chapter={n} />
      </div>
    </div>
  );
}
