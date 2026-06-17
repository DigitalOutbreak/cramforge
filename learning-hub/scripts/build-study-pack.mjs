#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import * as cheerio from "cheerio";

const [, , slugArg] = process.argv;

const ROOT = path.join(import.meta.dirname, "..");
const BOOKS_DIR = path.join(ROOT, "src", "content", "books");
const PACKS_DIR = path.join(ROOT, "study-materials");
const catalog = JSON.parse(
  fs.readFileSync(path.join(BOOKS_DIR, "index.json"), "utf-8"),
);

const books = slugArg ? catalog.filter((book) => book.slug === slugArg) : catalog;
if (slugArg && books.length === 0) {
  console.error(`unknown book slug: ${slugArg}`);
  process.exit(1);
}

function cleanText(value) {
  return value.replace(/\s+/g, " ").trim();
}

function escapeMd(value) {
  return value.replace(/\|/g, "\\|");
}

function htmlToMarkdown(html) {
  const $ = cheerio.load(html);
  const lines = [];

  function emit(line = "") {
    const previous = lines.at(-1);
    if (line === "" && previous === "") return;
    lines.push(line);
  }

  function inline($node) {
    return cleanText($node.text());
  }

  $("body")
    .children()
    .each((_, node) => {
      const $node = $(node);
      const tag = node.tagName?.toLowerCase();

      if (/^h[1-6]$/.test(tag)) {
        emit();
        emit(`${"#".repeat(Number(tag.slice(1)))} ${inline($node)}`);
        emit();
        return;
      }

      if (tag === "p") {
        const text = inline($node);
        if (text) {
          emit(text);
          emit();
        }
        return;
      }

      if (tag === "ul" || tag === "ol") {
        emit();
        $node.children("li").each((index, li) => {
          const marker = tag === "ol" ? `${index + 1}.` : "-";
          emit(`${marker} ${inline($(li))}`);
        });
        emit();
        return;
      }

      if (tag === "blockquote") {
        emit();
        inline($node)
          .split(/\n+/)
          .map(cleanText)
          .filter(Boolean)
          .forEach((line) => emit(`> ${line}`));
        emit();
        return;
      }

      if (tag === "pre") {
        emit();
        emit("```");
        emit($node.text().trimEnd());
        emit("```");
        emit();
        return;
      }

      if (tag === "table") {
        const rows = [];
        $node.find("tr").each((_, tr) => {
          const cells = $(tr)
            .children("th, td")
            .map((_, cell) => escapeMd(inline($(cell))))
            .get();
          if (cells.length) rows.push(cells);
        });
        if (rows.length) {
          emit();
          emit(`| ${rows[0].join(" | ")} |`);
          emit(`| ${rows[0].map(() => "---").join(" | ")} |`);
          rows.slice(1).forEach((row) => emit(`| ${row.join(" | ")} |`));
          emit();
        }
        return;
      }

      const text = inline($node);
      if (text) {
        emit(text);
        emit();
      }
    });

  return lines.join("\n").trim() + "\n";
}

function chapterMarkdown(book, chapter) {
  const htmlPath = path.join(
    BOOKS_DIR,
    book.slug,
    "chapters",
    chapter.file,
  );
  const body = htmlToMarkdown(fs.readFileSync(htmlPath, "utf-8"));
  return [
    "---",
    `book_slug: ${book.slug}`,
    `book_title: ${JSON.stringify(book.title)}`,
    `chapter: ${chapter.n}`,
    `chapter_title: ${JSON.stringify(chapter.title)}`,
    "---",
    "",
    body,
  ].join("\n");
}

function readme(book) {
  return `# ${book.title}

This folder is the AI-readable study pack for \`${book.slug}\`.

## How to use with an AI coding agent

Ask your agent:

> Read this README, then read the files in \`chapters/\`. Fill in \`study-guide.md\` with summaries, key terms, flashcards, quizzes, and cram prompts for this book.

## Files

- \`chapters/chNN.md\` - source chapters converted from the imported EPUB.
- \`study-guide.md\` - structured Markdown output for generated study material.
- \`agent-instructions.md\` - stricter generation rules for the agent.

## Book metadata

- Slug: \`${book.slug}\`
- Title: ${book.title}
- Author: ${book.author || "Unknown"}
- Chapters: ${book.chapters.length}
`;
}

function studyGuideTemplate(book) {
  const chapterSections = book.chapters
    .map(
      (chapter) => `## Chapter ${chapter.n}: ${chapter.title}

### Summary

### Key Terms

| Term | Definition | Why it matters |
| --- | --- | --- |

### Flashcards

| Front | Back |
| --- | --- |

### Quiz Questions

1. 

### Cram Notes

`,
    )
    .join("\n");

  return `# Study Guide: ${book.title}

## Book-Level Summary

## Exam / Review Strategy

## High-Yield Concepts

| Concept | Explanation | Where it appears |
| --- | --- | --- |

${chapterSections}
`;
}

function agentInstructions(book) {
  return `# Agent Instructions

You are generating study material for \`${book.title}\`.

Use only the source text in \`chapters/\` unless the user explicitly asks you to add outside context.

Fill \`study-guide.md\` with:

- concise chapter summaries
- key terms with definitions
- flashcards
- quiz questions with answer keys when useful
- cram notes for fast review

Keep generated material grounded in the source chapters. If a chapter is mostly front matter or contains little useful study content, say so briefly.

Do not overwrite the imported reader files in \`src/content/books/${book.slug}/\`.
`;
}

for (const book of books) {
  const outDir = path.join(PACKS_DIR, book.slug);
  const chaptersDir = path.join(outDir, "chapters");
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(chaptersDir, { recursive: true });

  fs.writeFileSync(path.join(outDir, "README.md"), readme(book));
  fs.writeFileSync(path.join(outDir, "study-guide.md"), studyGuideTemplate(book));
  fs.writeFileSync(path.join(outDir, "agent-instructions.md"), agentInstructions(book));

  for (const chapter of book.chapters) {
    const fileName = `ch${String(chapter.n).padStart(2, "0")}.md`;
    fs.writeFileSync(path.join(chaptersDir, fileName), chapterMarkdown(book, chapter));
  }

  console.log(`study-pack: ${book.slug} (${book.chapters.length} chapters)`);
}
