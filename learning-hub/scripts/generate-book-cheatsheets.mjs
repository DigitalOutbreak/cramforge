#!/usr/bin/env node
// Build lightweight study scaffolds for every ingested HTML book.
import fs from "node:fs";
import path from "node:path";

const ROOT = path.join(import.meta.dirname, "..");
const BOOKS_DIR = path.join(ROOT, "src", "content", "books");
const CATALOG_PATH = path.join(BOOKS_DIR, "index.json");
const OUT_PATH = path.join(BOOKS_DIR, "cheatsheets.json");

function readJson(file, fallback) {
  if (!fs.existsSync(file)) return fallback;
  return JSON.parse(fs.readFileSync(file, "utf-8"));
}

function stripHtml(html) {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function firstSentence(text) {
  return text.match(/[^.!?]+[.!?]/)?.[0]?.trim() || text.slice(0, 180).trim();
}

function chapterScaffold(book, chapter) {
  const file = path.join(
    BOOKS_DIR,
    book.slug,
    "chapters",
    chapter.file,
  );
  const text = fs.existsSync(file) ? stripHtml(fs.readFileSync(file, "utf-8")) : "";
  const hook = firstSentence(text) || `Review the main ideas in ${chapter.title}.`;

  return {
    chapter: chapter.n,
    title: chapter.title,
    thesis: hook,
    tldr: [
      "Read the chapter once for structure.",
      "Mark unfamiliar terms and examples.",
      "Turn the hardest ideas into recall prompts.",
    ],
    big_ideas: [
      {
        heading: "Core claim",
        explanation: hook,
      },
    ],
    techniques: [],
    tradeoffs: [],
    key_terms: [],
    gotchas: [],
    exam_facts: [],
    generated: true,
  };
}

const catalog = readJson(CATALOG_PATH, []);
const output = Object.fromEntries(
  catalog.map((book) => [
    book.slug,
    {
      chapters: book.chapters.map((chapter) => chapterScaffold(book, chapter)),
      synthesis: {
        book_thesis: `${book.title} is part of this study library.`,
        book_in_sentences: [
          "Use this generated scaffold as a starting point, then replace it with your own exam notes.",
        ],
        mental_models: [],
        cram: [],
        glossary: [],
        generated: true,
      },
      generated: true,
    },
  ]),
);

fs.writeFileSync(OUT_PATH, JSON.stringify(output, null, 2));
console.log(`cheatsheets: ${Object.keys(output).length} books`);
