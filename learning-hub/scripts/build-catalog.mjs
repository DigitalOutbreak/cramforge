#!/usr/bin/env node
// Collect all book manifests into src/content/books/index.json (the client-
// importable catalog). Run after any ingest-epub.mjs invocation.
import fs from "node:fs";
import path from "node:path";

const ROOT = path.join(import.meta.dirname, "..");
const BOOKS_DIR = path.join(ROOT, "src", "content", "books");

const catalog = fs
  .readdirSync(BOOKS_DIR, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => {
    const manifestPath = path.join(BOOKS_DIR, d.name, "manifest.json");
    if (!fs.existsSync(manifestPath)) return null;
    return JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
  })
  .filter(Boolean)
  .sort((a, b) => a.slug.localeCompare(b.slug));

fs.writeFileSync(
  path.join(BOOKS_DIR, "index.json"),
  JSON.stringify(catalog, null, 2),
);
console.log(
  `catalog: ${catalog.length} books, ${catalog.reduce((s, b) => s + b.chapters.length, 0)} chapters`,
);
catalog.forEach((b) => console.log(`  ${b.slug} (${b.chapters.length})`));
