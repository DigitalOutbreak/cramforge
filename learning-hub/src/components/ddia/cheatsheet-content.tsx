"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MarksPanel } from "@/components/ddia/marks-panel";
import { QuizPanel } from "@/components/ddia/quiz-panel";
import { GenerateStudyMaterialsButton } from "@/components/study/generate-study-materials-button";
import {
  bookCheat,
  chapterCheat,
  type CheatData,
  type CramPrompt,
  type SourceMeta,
  type Term,
} from "@/lib/books/cheatsheets";
import {
  chapterDisplayTitle,
  chapterLongLabel,
  getBookChapter,
} from "@/lib/books/catalog";

function GroupHeader({
  label,
  color,
  count,
}: {
  label: string;
  color: string;
  count?: number;
}) {
  return (
    <div className="mb-2 flex items-center justify-between gap-3">
      <h4
        className="inline-flex rounded-md px-2 py-0.5 font-mono text-[0.68rem] font-medium uppercase tracking-[0.1em]"
        style={{ color: `var(${color})`, backgroundColor: `var(${color}-bg)` }}
      >
        {label}
      </h4>
      {typeof count === "number" && (
        <span className="font-mono text-[0.68rem] tabular-nums text-muted-foreground">
          {count}
        </span>
      )}
    </div>
  );
}

function IndexPill({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full border border-border/70 bg-background/60 px-1.5 font-mono text-[0.68rem] leading-none text-muted-foreground">
      {children}
    </span>
  );
}

function termKey(term: string) {
  return term.trim().toLowerCase();
}

function sourceForChapter(book: string, n: number, section?: string): SourceMeta {
  const meta = getBookChapter(book, n);
  const label = meta ? chapterLongLabel(meta) : `Ch ${n}`;
  const title = meta ? chapterDisplayTitle(meta) : `Chapter ${n}`;
  return {
    scope: "chapter",
    chapter: n,
    label,
    detail: section ? `${title} · ${section}` : title,
  };
}

function bookSource(label = "Book-wide"): SourceMeta {
  return { scope: "book", label, detail: "Applies across the book" };
}

function sourceTitle(source: SourceMeta) {
  return [source.label, source.detail].filter(Boolean).join(" · ");
}

function sourceChipLabel(source: SourceMeta) {
  if (source.scope === "book") return source.label ?? "Book-wide";
  const detail = source.detail?.split(" · ").at(-1);
  return [source.label, detail].filter(Boolean).join(" · ");
}

function SourceChip({ source }: { source: SourceMeta }) {
  return (
    <span
      className="inline-flex max-w-full items-center rounded-full border border-border/70 bg-background/55 px-2 py-0.5 font-mono text-[0.66rem] uppercase tracking-[0.08em] text-muted-foreground"
      title={sourceTitle(source)}
    >
      <span className="truncate">{sourceChipLabel(source)}</span>
    </span>
  );
}

function SourceRow({ sources }: { sources: SourceMeta[] }) {
  const [first, ...rest] = sources;
  if (!first) return null;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">
      <SourceChip source={first} />
      {rest.length > 0 && (
        <span
          className="font-mono text-[0.66rem] uppercase tracking-[0.08em] text-muted-foreground"
          title={sources.map(sourceTitle).join("\n")}
        >
          +{rest.length}
        </span>
      )}
    </div>
  );
}

function buildTermSources(book: string | null, data: CheatData) {
  const map = new Map<string, SourceMeta[]>();
  if (!book) return map;
  for (const chapter of data.chapters) {
    const source = sourceForChapter(book, chapter.chapter);
    for (const term of chapter.key_terms) {
      const key = termKey(term.term);
      const current = map.get(key) ?? [];
      if (!current.some((item) => item.chapter === source.chapter)) {
        current.push(source);
      }
      map.set(key, current);
    }
  }
  return map;
}

function sourcesForTerm(term: Term, sourceIndex: Map<string, SourceMeta[]>) {
  return term.source
    ? [term.source]
    : (sourceIndex.get(termKey(term.term)) ?? [bookSource("Book glossary")]);
}

function cramSources(item: CramPrompt, sourceIndex: Map<string, SourceMeta[]>, book: string | null) {
  if (item.source) return [item.source];

  const chapterMatch = item.q.match(/\b(?:Chapter|Ch)\s+(\d+)\b/i);
  if (chapterMatch && book) {
    return [sourceForChapter(book, Number.parseInt(chapterMatch[1], 10))];
  }

  const defineMatch = item.q.match(/^Define\s+(.+?)(?:\s+without looking|\s+and name|[.?]|$)/i);
  if (defineMatch) {
    const termSources = sourceIndex.get(termKey(defineMatch[1]));
    if (termSources?.length) return termSources;
  }

  return [bookSource()];
}

function SourceFilter({
  value,
  onChange,
  currentLabel,
}: {
  value: "current" | "book" | "all";
  onChange: (value: "current" | "book" | "all") => void;
  currentLabel: string;
}) {
  const options: Array<{ value: "current" | "book" | "all"; label: string }> = [
    { value: "current", label: currentLabel },
    { value: "book", label: "Book-wide" },
    { value: "all", label: "All" },
  ];

  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={[
            "min-h-9 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
            value === option.value
              ? "border-foreground/25 bg-foreground text-background"
              : "border-border/70 bg-muted/20 text-muted-foreground hover:bg-muted/45 hover:text-foreground",
          ].join(" ")}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function StudySection({
  label,
  color,
  count,
  source,
  defaultOpen = false,
  children,
}: {
  label: string;
  color: string;
  count: number;
  source: SourceMeta;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details
      open={defaultOpen}
      className="group rounded-lg border border-border/70 bg-muted/10"
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-3 py-2 outline-none transition-colors hover:bg-muted/25 focus-visible:ring-2 focus-visible:ring-ring/70 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span
            className="inline-flex rounded-md px-2 py-0.5 font-mono text-[0.68rem] font-medium uppercase tracking-[0.1em]"
            style={{ color: `var(${color})`, backgroundColor: `var(${color}-bg)` }}
          >
            {label}
          </span>
          <span className="ml-2 font-mono text-[0.68rem] tabular-nums text-muted-foreground">
            {count}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <SourceChip source={source} />
          <span className="font-mono text-[0.66rem] uppercase tracking-[0.08em] text-muted-foreground">
            <span className="group-open:hidden">Open</span>
            <span className="hidden group-open:inline">Hide</span>
          </span>
        </span>
      </summary>
      <div className="border-t border-border/60 px-3 py-3">{children}</div>
    </details>
  );
}

function ChapterView({ book, n }: { book: string; n: number }) {
  const d = chapterCheat(book, n);
  const meta = getBookChapter(book, n);
  const chapterSource = sourceForChapter(book, n);
  if (!d) {
    return (
      <p className="text-sm text-muted-foreground">
        No cheatsheet data for this chapter.
      </p>
    );
  }
  return (
    <div className="space-y-6 pb-10" key={n}>
      <div>
        <div className="font-mono text-[0.7rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
          {meta ? chapterLongLabel(meta) : `Chapter ${n}`}
        </div>
        <h3 className="mt-1 text-lg font-bold leading-tight tracking-[-0.02em]">
          {meta ? chapterDisplayTitle(meta) : d.title}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {d.thesis}
        </p>
        <SourceRow sources={[chapterSource]} />
        <div className="mt-3 flex flex-wrap gap-1.5">
          {[
            `${d.big_ideas.length} ideas`,
            `${d.key_terms.length} terms`,
            `${d.techniques.length} techniques`,
            `${d.tradeoffs.length} tradeoffs`,
          ].map((label) => (
            <span
              key={label}
              className="rounded-full border border-border/70 bg-muted/25 px-2 py-0.5 font-mono text-[0.66rem] uppercase tracking-[0.08em] text-muted-foreground"
            >
              {label}
            </span>
          ))}
        </div>
      </div>

      {d.tldr?.length > 0 && (
        <ul className="space-y-1.5">
          {d.tldr.map((t, i) => (
            <li
              key={i}
              className="flex gap-2.5 rounded-lg border border-border/70 bg-muted/25 px-3 py-2 text-sm leading-relaxed"
            >
              <IndexPill>{String(i + 1).padStart(2, "0")}</IndexPill>
              <span className="text-muted-foreground">{t}</span>
            </li>
          ))}
        </ul>
      )}

      {d.big_ideas?.length > 0 && (
        <StudySection
          label="Big ideas"
          color="--c-idea"
          count={d.big_ideas.length}
          source={sourceForChapter(book, n, "Big ideas")}
          defaultOpen
        >
          <div className="space-y-3">
            {d.big_ideas.map((b, i) => (
              <div
                key={i}
                className="rounded-lg border border-border/70 bg-muted/20 px-3 py-2.5"
              >
                <div className="mb-1.5 flex items-start gap-2">
                  <IndexPill>{i + 1}</IndexPill>
                  <b className="text-sm leading-snug">{b.heading}</b>
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {b.explanation}
                </p>
              </div>
            ))}
          </div>
        </StudySection>
      )}

      {d.techniques?.length > 0 && (
        <StudySection
          label="Techniques & algorithms"
          color="--c-tech"
          count={d.techniques.length}
          source={sourceForChapter(book, n, "Techniques")}
        >
          <div className="space-y-2">
            {d.techniques.map((t, i) => (
              <div
                key={i}
                className="rounded-lg border border-border/70 bg-muted/25 px-3 py-2.5 text-sm"
              >
                <b className="block" style={{ color: "var(--c-tech)" }}>
                  {t.name}
                </b>
                <p className="mt-1 leading-relaxed text-muted-foreground">{t.what}</p>
                {t.when && (
                  <p className="mt-2 rounded-md bg-background/45 px-2 py-1.5 text-xs leading-relaxed text-muted-foreground">
                    <span className="font-medium text-foreground/80">When: </span>
                    {t.when}
                  </p>
                )}
              </div>
            ))}
          </div>
        </StudySection>
      )}

      {d.tradeoffs?.length > 0 && (
        <StudySection
          label="Key tradeoffs"
          color="--c-trade"
          count={d.tradeoffs.length}
          source={sourceForChapter(book, n, "Tradeoffs")}
        >
          <div className="space-y-2">
            {d.tradeoffs.map((t, i) => (
              <div
                key={i}
                className="rounded-lg border border-border/70 px-3 py-2.5 text-sm"
                style={{ backgroundColor: "var(--c-trade-bg)" }}
              >
                <div className="mb-1 flex items-start gap-2">
                  <IndexPill>{i + 1}</IndexPill>
                  <b className="leading-snug" style={{ color: "var(--c-trade)" }}>
                    {t.decision}
                  </b>
                </div>
                <p className="leading-relaxed text-muted-foreground">{t.options}</p>
              </div>
            ))}
          </div>
        </StudySection>
      )}

      {d.key_terms?.length > 0 && (
        <StudySection
          label="Key terms"
          color="--c-term"
          count={d.key_terms.length}
          source={sourceForChapter(book, n, "Terms")}
        >
          <dl className="space-y-2">
            {d.key_terms.map((t, i) => (
              <div
                key={i}
                className="rounded-lg border border-border/70 bg-muted/20 px-3 py-2.5"
              >
                <dt
                  className="text-sm font-semibold"
                  style={{ color: "var(--c-term)" }}
                >
                  {t.term}
                </dt>
                <dd className="text-sm text-muted-foreground">{t.definition}</dd>
                <SourceRow sources={[sourceForChapter(book, n)]} />
              </div>
            ))}
          </dl>
        </StudySection>
      )}

      {d.gotchas?.length > 0 && (
        <StudySection
          label="Pitfalls"
          color="--c-gotcha"
          count={d.gotchas.length}
          source={sourceForChapter(book, n, "Pitfalls")}
        >
          <ul className="space-y-1.5">
            {d.gotchas.map((g, i) => (
              <li
                key={i}
                className="rounded-lg border border-border/70 px-3 py-2 text-sm leading-relaxed"
                style={{ backgroundColor: "var(--c-gotcha-bg)" }}
              >
                <span className="mr-2 font-mono text-[0.68rem] uppercase tracking-[0.08em] text-muted-foreground">
                  Pitfall
                </span>
                {g}
              </li>
            ))}
          </ul>
        </StudySection>
      )}

      {d.exam_facts?.length > 0 && (
        <StudySection
          label="Memorize"
          color="--c-fact"
          count={d.exam_facts.length}
          source={sourceForChapter(book, n, "Recall")}
        >
          <ul className="space-y-1.5">
            {d.exam_facts.map((g, i) => (
              <li
                key={i}
                className="rounded-lg border border-border/70 px-3 py-2 text-sm leading-relaxed"
                style={{ backgroundColor: "var(--c-fact-bg)" }}
              >
                <span className="mr-2 font-mono text-[0.68rem] uppercase tracking-[0.08em] text-muted-foreground">
                  Recall
                </span>
                {g}
              </li>
            ))}
          </ul>
        </StudySection>
      )}
    </div>
  );
}

function GlossaryView({
  data,
  book,
  chapter,
}: {
  data: CheatData;
  book: string | null;
  chapter: number | null;
}) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"current" | "book" | "all">("current");
  const { synthesis } = data;
  const glossary = synthesis.glossary;
  const sourceIndex = useMemo(() => buildTermSources(book, data), [book, data]);
  const currentLabel =
    book && chapter
      ? (getBookChapter(book, chapter) ? chapterLongLabel(getBookChapter(book, chapter)!) : `Ch ${chapter}`)
      : "This chapter";
  const items = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const sorted = [...glossary]
      .map((term) => ({ term, sources: sourcesForTerm(term, sourceIndex) }))
      .filter((item) => {
        if (filter === "all") return true;
        if (filter === "current") {
          return Boolean(
            chapter && item.sources.some((source) => source.chapter === chapter),
          );
        }
        return (
          item.sources.some((source) => source.scope === "book") ||
          item.sources.length > 1
        );
      })
      .sort((a, b) => a.term.term.toLowerCase().localeCompare(b.term.term.toLowerCase()));
    if (!needle) return sorted;
    return sorted.filter(
      (g) =>
        g.term.term.toLowerCase().includes(needle) ||
        g.term.definition.toLowerCase().includes(needle) ||
        g.sources.some((source) => sourceTitle(source).toLowerCase().includes(needle)),
    );
  }, [chapter, filter, glossary, q, sourceIndex]);

  return (
    <div className="space-y-3 pb-10">
      <SourceFilter
        value={filter}
        onChange={setFilter}
        currentLabel={currentLabel}
      />
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={`Search ${synthesis.glossary.length} terms…`}
          className="pl-8"
        />
      </div>
      <div className="flex items-center justify-between">
        <span className="font-mono text-[0.68rem] uppercase tracking-[0.12em] text-muted-foreground">
          {items.length} shown
        </span>
        <span className="text-xs text-muted-foreground">
          {synthesis.glossary.length} total
        </span>
      </div>
      <dl className="space-y-2.5">
        {items.map((g, i) => (
          <div
            key={i}
            className="rounded-lg border border-border/70 bg-muted/20 px-3 py-2.5"
          >
            <dt
              className="text-sm font-semibold"
              style={{ color: "var(--c-term)" }}
            >
              {g.term.term}
            </dt>
            <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {g.term.definition}
            </dd>
            <SourceRow sources={g.sources} />
          </div>
        ))}
        {items.length === 0 && (
          <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
            No matches.
          </p>
        )}
      </dl>
    </div>
  );
}

function CramView({
  data,
  book,
  chapter,
}: {
  data: CheatData;
  book: string | null;
  chapter: number | null;
}) {
  const [filter, setFilter] = useState<"current" | "book" | "all">("current");
  const { synthesis } = data;
  const sourceIndex = useMemo(() => buildTermSources(book, data), [book, data]);
  const currentLabel =
    book && chapter
      ? (getBookChapter(book, chapter) ? chapterLongLabel(getBookChapter(book, chapter)!) : `Ch ${chapter}`)
      : "This chapter";
  const items = useMemo(
    () =>
      synthesis.cram
        .map((qa) => ({ qa, sources: cramSources(qa, sourceIndex, book) }))
        .filter((item) => {
          if (filter === "all") return true;
          if (filter === "current") {
            return (
              item.sources.some((source) => source.scope === "book") ||
              Boolean(chapter && item.sources.some((source) => source.chapter === chapter))
            );
          }
          return item.sources.some((source) => source.scope === "book");
        }),
    [book, chapter, filter, sourceIndex, synthesis.cram],
  );
  return (
    <div className="space-y-3 pb-10">
      <SourceFilter
        value={filter}
        onChange={setFilter}
        currentLabel={currentLabel}
      />
      <p className="text-sm leading-relaxed text-muted-foreground">
        Use these as closed-book prompts. Say the answer first, then open the row.
      </p>
      <div className="font-mono text-[0.68rem] uppercase tracking-[0.12em] text-muted-foreground">
        {items.length} shown · {synthesis.cram.length} total
      </div>
      <Accordion className="w-full">
        {items.map(({ qa, sources }, i) => (
          <AccordionItem key={i} value={`q${i}`}>
            <AccordionTrigger className="text-left text-sm">
              <span className="flex min-w-0 flex-col items-start gap-1.5 pr-2">
                <span className="flex items-start gap-2">
                  <IndexPill>{i + 1}</IndexPill>
                  <span>{qa.q}</span>
                </span>
                <span className="pl-7">
                  <SourceRow sources={sources} />
                </span>
              </span>
            </AccordionTrigger>
            <AccordionContent className="rounded-lg border border-border/70 bg-muted/25 px-3 py-2.5 text-sm leading-relaxed text-muted-foreground">
              {qa.a}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}

function BookView({ data }: { data: CheatData }) {
  const { synthesis } = data;
  const source = bookSource();
  return (
    <div className="space-y-6 pb-10">
      <section>
        <GroupHeader label="The whole book" color="--c-tech" />
        <p className="rounded-lg border border-border/70 bg-muted/20 px-3 py-2.5 text-sm leading-relaxed text-muted-foreground">
          {synthesis.book_thesis}
          <span className="mt-2 block">
            <SourceChip source={source} />
          </span>
        </p>
      </section>
      <section>
        <h4 className="mb-2 text-sm font-semibold">Book map</h4>
        <ol className="space-y-1.5">
          {synthesis.book_in_sentences.map((s, i) => (
            <li
              key={i}
              className="flex gap-2.5 rounded-lg border border-border/70 bg-muted/20 px-3 py-2 text-sm leading-relaxed text-muted-foreground"
            >
              <IndexPill>{i + 1}</IndexPill>
              <span className="min-w-0">
                {s}
                <SourceRow sources={[source]} />
              </span>
            </li>
          ))}
        </ol>
      </section>
      <section>
        <GroupHeader
          label="Mental models"
          color="--c-idea"
          count={synthesis.mental_models.length}
        />
        <div className="space-y-2.5">
          {synthesis.mental_models.map((m, i) => (
            <div
              key={i}
              className="rounded-lg border border-border/70 bg-muted/20 px-3 py-2.5"
            >
              <b className="text-sm" style={{ color: "var(--c-idea)" }}>
                {m.name}
              </b>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  {m.idea}
                </p>
                <SourceRow sources={[source]} />
              </div>
            ))}
        </div>
      </section>
    </div>
  );
}

export function CheatsheetContent({
  book,
  chapter,
}: {
  book: string | null;
  chapter: number | null;
}) {
  const [tab, setTab] = useState("chapter");
  const data = bookCheat(book);

  if (!data) {
    return (
      <div className="flex h-full flex-col">
        <div className="border-b px-4 py-2.5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold">Highlights &amp; notes</h3>
            <GenerateStudyMaterialsButton book={book} size="sm" />
          </div>
        </div>
        <ScrollArea className="min-h-0 flex-1">
          <div className="px-4 py-4">
            <MarksPanel book={book} chapter={chapter} />
          </div>
        </ScrollArea>
      </div>
    );
  }

  return (
    <Tabs
      value={tab}
      onValueChange={setTab}
      className="flex h-full flex-col gap-0"
    >
      <div className="border-b px-3 py-2">
        <TabsList className="min-h-10 w-full">
          <TabsTrigger value="chapter" className="min-h-8 flex-1 text-xs">
            Chapter
          </TabsTrigger>
          <TabsTrigger value="marks" className="min-h-8 flex-1 text-xs">
            Marks
          </TabsTrigger>
          <TabsTrigger value="quiz" className="min-h-8 flex-1 text-xs">
            Quiz
          </TabsTrigger>
          <TabsTrigger value="glossary" className="min-h-8 flex-1 text-xs">
            Terms
          </TabsTrigger>
          <TabsTrigger value="cram" className="min-h-8 flex-1 text-xs">
            Cram
          </TabsTrigger>
          <TabsTrigger value="book" className="min-h-8 flex-1 text-xs">
            Book
          </TabsTrigger>
        </TabsList>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="px-4 py-4">
          <TabsContent value="chapter" className="mt-0">
            {book && chapter ? (
              <ChapterView book={book} n={chapter} />
            ) : (
              <p className="text-sm text-muted-foreground">
                Open a chapter to see its cheatsheet here.
              </p>
            )}
          </TabsContent>
          <TabsContent value="marks" className="mt-0">
            <MarksPanel book={book} chapter={chapter} />
          </TabsContent>
          <TabsContent value="quiz" className="mt-0">
            <QuizPanel key={`${book}:${chapter}`} book={book} chapter={chapter} />
          </TabsContent>
          <TabsContent value="glossary" className="mt-0">
            <GlossaryView data={data} book={book} chapter={chapter} />
          </TabsContent>
          <TabsContent value="cram" className="mt-0">
            <CramView data={data} book={book} chapter={chapter} />
          </TabsContent>
          <TabsContent value="book" className="mt-0">
            <BookView data={data} />
          </TabsContent>
        </div>
      </ScrollArea>
    </Tabs>
  );
}
