"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Index } from "flexsearch";
import { Search } from "lucide-react";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import type { SearchEntry } from "@/app/read/[book]/search-index/route";

function snippet(text: string, query: string, radius = 90) {
  const lower = text.toLowerCase();
  const token = query.toLowerCase().split(/\s+/).filter(Boolean)[0] ?? "";
  const at = token ? lower.indexOf(token) : -1;
  if (at === -1) return text.slice(0, radius * 2) + (text.length > radius * 2 ? "…" : "");
  const start = Math.max(0, at - radius);
  const end = Math.min(text.length, at + token.length + radius);
  return (
    (start > 0 ? "…" : "") +
    text.slice(start, end).trim() +
    (end < text.length ? "…" : "")
  );
}

export function BookSearch({
  book,
  currentChapter,
}: {
  book: string;
  currentChapter: number | null;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [store, setStore] = useState<{
    entries: SearchEntry[];
    index: Index;
  } | null>(null);
  const router = useRouter();

  // load + build the index the first time the palette opens
  useEffect(() => {
    if (!open || store) return;
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch(`/read/${book}/search-index`);
        if (!res.ok) return;
        const data: SearchEntry[] = await res.json();
        if (cancelled) return;
        const index = new Index({ tokenize: "forward" });
        data.forEach((entry, i) =>
          index.add(i, `${entry.heading} ${entry.text}`),
        );
        setStore({ entries: data, index });
      } catch {}
    })();

    return () => {
      cancelled = true;
    };
  }, [open, store, book]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((v) => !v);
        return;
      }
      if (event.key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey) {
        const t = event.target as HTMLElement | null;
        if (
          t &&
          (t.tagName === "INPUT" ||
            t.tagName === "TEXTAREA" ||
            t.isContentEditable)
        ) {
          return;
        }
        event.preventDefault();
        setOpen(true);
      }
    }

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const results = useMemo(() => {
    const q = query.trim();
    if (!q || !store) return [];
    const ids = store.index.search(q, { limit: 20 }) as number[];
    return ids.map((i) => store.entries[i]).filter(Boolean);
  }, [store, query]);

  function jumpTo(entry: SearchEntry) {
    setOpen(false);
    setQuery("");

    if (entry.chapter === currentChapter && entry.id) {
      document.getElementById(entry.id)?.scrollIntoView({ block: "start" });
      return;
    }

    router.push(
      `/read/${book}/${entry.chapter}${entry.id ? `#${entry.id}` : ""}`,
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search the book"
        className="inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[0.8rem] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <Search className="size-4" />
        <span className="hidden md:inline">Search</span>
        <kbd className="hidden rounded border bg-muted px-1 font-mono text-[10px] md:inline">
          ⌘K
        </kbd>
      </button>
      <CommandDialog
        open={open}
        onOpenChange={(value) => {
          setOpen(value);
          if (!value) setQuery("");
        }}
        title="Search the book"
        description="Full-text search across all chapters."
      >
        <Command shouldFilter={false}>
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder={store ? "Search all chapters…" : "Loading index…"}
          />
          <CommandList>
            <CommandEmpty>
              {query.trim() ? "No matches." : "Type to search the whole book."}
            </CommandEmpty>
            {results.map((entry, i) => (
              <CommandItem
                key={`${entry.chapter}-${entry.id}-${i}`}
                value={`${entry.chapter}-${entry.id}-${i}`}
                onSelect={() => jumpTo(entry)}
                className="flex-col items-start gap-1 py-2.5"
              >
                <span className="flex w-full min-w-0 items-baseline gap-2">
                  <span className="shrink-0 font-mono text-[0.7rem] uppercase tracking-wider text-muted-foreground">
                    Ch {entry.chapter}
                  </span>
                  <span className="truncate text-sm font-medium">
                    {entry.heading}
                  </span>
                </span>
                <span className="line-clamp-2 text-xs leading-5 text-muted-foreground">
                  {snippet(entry.text, query)}
                </span>
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}
