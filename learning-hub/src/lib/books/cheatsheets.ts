import generatedData from "@/content/books/cheatsheets.json";

export type SourceMeta = {
  scope?: "chapter" | "book";
  chapter?: number;
  label?: string;
  detail?: string;
};

export type Term = { term: string; definition: string; source?: SourceMeta };
export type CramPrompt = { q: string; a: string; source?: SourceMeta };

export type ChapterCheat = {
  chapter: number;
  title: string;
  thesis: string;
  tldr: string[];
  big_ideas: Array<{ heading: string; explanation: string }>;
  techniques: Array<{ name: string; what: string; when?: string }>;
  tradeoffs: Array<{ decision: string; options: string }>;
  key_terms: Term[];
  gotchas: string[];
  exam_facts: string[];
  generated?: boolean;
};

export type Synthesis = {
  book_thesis: string;
  book_in_sentences: string[];
  mental_models: Array<{ name: string; idea: string }>;
  cram: CramPrompt[];
  glossary: Term[];
  generated?: boolean;
};

export type CheatData = {
  chapters: ChapterCheat[];
  synthesis: Synthesis;
  generated?: boolean;
};

const generated = generatedData as Record<string, CheatData>;

export function bookCheat(slug: string | null | undefined): CheatData | null {
  if (!slug) return null;
  return generated[slug] ?? null;
}

export function chapterCheat(
  slug: string | null | undefined,
  chapter: number | null | undefined,
): ChapterCheat | null {
  if (!chapter) return null;
  return bookCheat(slug)?.chapters.find((c) => c.chapter === chapter) ?? null;
}

export function hasBookCheatsheet(slug: string | null | undefined) {
  return Boolean(bookCheat(slug));
}
