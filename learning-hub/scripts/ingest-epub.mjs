#!/usr/bin/env node
/**
 * Generic EPUB -> CramForge book ingester.
 *
 *   node scripts/ingest-epub.mjs "<path/to/book.epub>" <slug> [--title "..."] [--author "..."]
 *
 * Output:
 *   src/content/books/<slug>/manifest.json
 *   src/content/books/<slug>/chapters/chNN.html   (clean body fragments)
 *   public/books/<slug>/assets/*                  (images)
 *
 * The fragments are designed for the .book-content reader styles: headings get
 * ids (section nav + deep links), images get absolute /books/<slug>/assets
 * paths, internal links are rewritten to /read/<slug>/<n>#fragment, and
 * footnote-ish anchors are tagged data-type="noteref" for the popover.
 */
import fs from "node:fs";
import path from "node:path";
import AdmZip from "adm-zip";
import * as cheerio from "cheerio";

const [, , epubPath, slug, ...rest] = process.argv;
if (!epubPath || !slug) {
  console.error('usage: ingest-epub.mjs "<book.epub>" <slug> [--title t] [--author a]');
  process.exit(1);
}
const opts = {};
for (let i = 0; i < rest.length; i += 2) {
  if (rest[i] === "--title") opts.title = rest[i + 1];
  if (rest[i] === "--author") opts.author = rest[i + 1];
}

const ROOT = path.join(import.meta.dirname, "..");
const CONTENT_DIR = path.join(ROOT, "src", "content", "books", slug);
const ASSETS_DIR = path.join(ROOT, "public", "books", slug, "assets");

const zip = new AdmZip(epubPath);
const entries = new Map(zip.getEntries().map((e) => [e.entryName, e]));

function readEntry(name) {
  const entry = entries.get(name) ?? entries.get(decodeURIComponent(name));
  if (!entry) return null;
  return entry.getData();
}

function readText(name) {
  const buf = readEntry(name);
  return buf ? buf.toString("utf-8") : null;
}

function resolveHref(fromFile, href) {
  const clean = decodeURIComponent(href.split("#")[0]);
  if (!clean) return fromFile;
  return path.posix.normalize(path.posix.join(path.posix.dirname(fromFile), clean));
}

// ---------------------------------------------------------------- container
const container = readText("META-INF/container.xml");
const opfPath = /full-path="([^"]+)"/.exec(container)?.[1];
if (!opfPath) throw new Error("no OPF path in container.xml");
const opfDir = path.posix.dirname(opfPath);

// ---------------------------------------------------------------------- OPF
const $opf = cheerio.load(readText(opfPath), { xmlMode: true });
const title = opts.title ?? $opf("metadata > dc\\:title").first().text().trim();
const author = opts.author ?? $opf("metadata > dc\\:creator").first().text().trim();

const manifest = new Map(); // id -> {href (zip path), mediaType, properties}
$opf("manifest > item").each((_, el) => {
  const $el = $opf(el);
  manifest.set($el.attr("id"), {
    href: path.posix.normalize(path.posix.join(opfDir, decodeURIComponent($el.attr("href")))),
    mediaType: $el.attr("media-type") ?? "",
    properties: $el.attr("properties") ?? "",
  });
});

const spineFiles = [];
$opf("spine > itemref").each((_, el) => {
  const item = manifest.get($opf(el).attr("idref"));
  if (item && /xhtml|html/.test(item.mediaType)) spineFiles.push(item.href);
});

// ---------------------------------------------------------------------- TOC
/**
 * Parse the TOC into a tree, then flatten: a parent entry whose children
 * spread across 2+ distinct spine files is a "part" — emit it and descend
 * (CS:APP-style nesting). Children that are sections within the parent's
 * file(s) stay merged into the parent page.
 */
function parseTocTree() {
  const navItem = [...manifest.values()].find((m) => m.properties.includes("nav"));
  if (navItem) {
    const $nav = cheerio.load(readText(navItem.href));
    const toc = $nav('nav[epub\\:type="toc"], nav#toc, nav').first();
    const walk = (ol) => {
      const out = [];
      ol.children("li").each((_, li) => {
        const $li = $nav(li);
        const a = $li.children("a").first();
        const href = a.attr("href");
        if (!href) return;
        out.push({
          title: a.text().replace(/\s+/g, " ").trim(),
          file: resolveHref(navItem.href, href),
          frag: href.split("#")[1] ?? null,
          children: walk($li.children("ol").first()),
        });
      });
      return out;
    };
    const tree = walk(toc.children("ol").first());
    if (tree.length) return tree;
  }
  const ncxItem = [...manifest.values()].find((m) => m.mediaType.includes("dtbncx"));
  if (ncxItem) {
    const $ncx = cheerio.load(readText(ncxItem.href), { xmlMode: true });
    const walk = ($parent) => {
      const out = [];
      $parent.children("navPoint").each((_, np) => {
        const $np = $ncx(np);
        const src = $np.children("content").attr("src");
        if (!src) return;
        out.push({
          title: $np
            .find("> navLabel > text")
            .first()
            .text()
            .replace(/\s+/g, " ")
            .trim(),
          file: resolveHref(ncxItem.href, src),
          frag: src.split("#")[1] ?? null,
          children: walk($np),
        });
      });
      return out;
    };
    const tree = walk($ncx("navMap").first());
    if (tree.length) return tree;
  }
  return [];
}

function flattenToc(items) {
  const out = [];
  for (const item of items) {
    const childFiles = new Set((item.children ?? []).map((c) => c.file));
    // Descend only into part-like containers whose children live in their
    // own files (CS:APP nests chapters under "Part I..."). Chapters keep
    // their sections merged even when sections are separate files.
    const partLike = /^(part|unit)\b/i.test(item.title);
    if (partLike && childFiles.size >= 2) {
      out.push({ title: item.title, file: item.file, frag: item.frag });
      out.push(...flattenToc(item.children));
    } else {
      out.push({ title: item.title, file: item.file, frag: item.frag });
    }
  }
  return out;
}

function parseToc() {
  return flattenToc(parseTocTree());
}

const toc = parseToc();
if (!toc.length) throw new Error("could not parse a TOC");

const SKIP = /^((inside )?(front|back) cover|cover|title ?page|half ?title|copyright|dedication|praise(\s|$)|more praise|about the (auth|publish|tech|cover|review)|acknowledg|index(es)?$|colophon|(table of )?contents( in detail)?$|brief contents|other books|errata|early (praise|release)|advance praise|reviews?$|frontispiece|copyright page|front matter|back matter|notes$|masteringengineering)/i;

function isSkippedTitle(t, bookTitle) {
  if (SKIP.test(t)) return true;
  // a page named like the book (or its subtitle-less prefix) is a title page
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const nt = norm(t);
  return nt.length > 4 && (nt === norm(bookTitle) || norm(bookTitle).startsWith(nt));
}

// ------------------------------------------------------------ page building
// Each kept TOC entry becomes one reader page; its content is the spine files
// from its anchor file up to (not incl.) the next TOC entry's anchor file.
const spineIndexOf = (file) => spineFiles.indexOf(file);

const tocInSpine = toc
  .map((t) => ({ ...t, spineIdx: spineIndexOf(t.file) }))
  .filter((t) => t.spineIdx !== -1);

const pages = []; // {title, files: [zip paths], frag, endFrag}
for (let i = 0; i < tocInSpine.length; i++) {
  const cur = tocInSpine[i];
  const next = tocInSpine[i + 1];
  if (isSkippedTitle(cur.title, title)) continue;

  const endIdx = next ? next.spineIdx : spineFiles.length;
  let files;
  if (next && next.spineIdx === cur.spineIdx) {
    files = [cur.file]; // multiple entries in one file → split by fragments
  } else {
    files = spineFiles.slice(cur.spineIdx, Math.max(endIdx, cur.spineIdx + 1));
  }
  pages.push({
    title: cur.title,
    files,
    frag: cur.frag,
    endFrag: next && next.spineIdx === cur.spineIdx ? next.frag : null,
  });
}

if (!pages.length) throw new Error("no content pages after filtering");

// map zip file → page number for internal link rewriting
const fileToPage = new Map();
pages.forEach((p, i) => {
  for (const f of p.files) {
    if (!fileToPage.has(f)) fileToPage.set(f, i + 1);
  }
});

// ------------------------------------------------------------- HTML cleanup
fs.rmSync(CONTENT_DIR, { recursive: true, force: true });
fs.rmSync(ASSETS_DIR, { recursive: true, force: true });
fs.mkdirSync(path.join(CONTENT_DIR, "chapters"), { recursive: true });
fs.mkdirSync(ASSETS_DIR, { recursive: true });

const copiedAssets = new Map(); // zip path -> public filename

function copyAsset(zipPath) {
  if (copiedAssets.has(zipPath)) return copiedAssets.get(zipPath);
  const data = readEntry(zipPath);
  if (!data) return null;
  const flat = zipPath.replace(/\//g, "_");
  fs.writeFileSync(path.join(ASSETS_DIR, flat), data);
  const publicPath = `/books/${slug}/assets/${flat}`;
  copiedAssets.set(zipPath, publicPath);
  return publicPath;
}

function slugifyId(text) {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .slice(0, 64) || "section"
  );
}

function extractBody(html, frag, endFrag) {
  const $ = cheerio.load(html);
  let $root = $("body");

  // fragment slicing for single-file epubs with many TOC entries per file
  if (frag || endFrag) {
    const start = frag ? $(`#${CSS_escape(frag)}`) : null;
    if (start && start.length) {
      // collect start element + following siblings until the end fragment
      const startEl = topLevelAncestor($, start, $root);
      const collected = [];
      let node = startEl;
      while (node && node.length) {
        if (endFrag && (node.attr("id") === endFrag || node.find(`#${CSS_escape(endFrag)}`).length)) {
          if (node.attr("id") === endFrag) break;
          // end anchor nested inside; keep the node and stop after
          collected.push(node);
          break;
        }
        collected.push(node);
        node = node.next();
      }
      if (collected.length) {
        const wrapper = $("<div></div>");
        for (const c of collected) wrapper.append(c.clone());
        $root = wrapper;
      }
    }
  }
  return { $, $root };
}

function CSS_escape(s) {
  return s.replace(/([^a-zA-Z0-9_-])/g, "\\$1");
}

function topLevelAncestor($, $el, $body) {
  let cur = $el;
  while (cur.parent().length && !cur.parent().is($body)) cur = cur.parent();
  return cur;
}

const manifestChapters = [];

pages.forEach((page, idx) => {
  const n = idx + 1;
  const parts = [];

  for (const file of page.files) {
    const html = readText(file);
    if (!html) continue;
    const isFirst = file === page.files[0];
    const { $, $root } = extractBody(
      html,
      isFirst ? page.frag : null,
      isFirst ? page.endFrag : null,
    );

    $root.find("script, style, link, meta, title").remove();
    $root.find('nav[epub\\:type="landmarks"], nav[epub\\:type="page-list"]').remove();

    // Publisher markup sometimes has <code> tags crossing block boundaries
    // (Pygments whitespace tokens, No Starch artifacts). Browsers then
    // "reconstruct" the code element across the rest of the page (mono-font
    // soup), and whitespace-only code renders as empty styled pills. Unwrap:
    //  - any code that ended up containing block-level elements
    //  - any code whose content is only whitespace
    const BLOCKISH =
      "p, div, section, ul, ol, dl, pre, h1, h2, h3, h4, h5, h6, table, blockquote, figure";
    for (let guard = 0; guard < 30; guard++) {
      const bad = $root.find("code").filter((_, el) => {
        const $el = $(el);
        if ($el.find(BLOCKISH).length > 0) return true;
        if ($el.find("code").length > 0) return true; // code never nests
        return $el.children().length === 0 && !$el.text().trim();
      });
      if (!bad.length) break;
      bad.each((_, el) => {
        const $el = $(el);
        $el.replaceWith($el.contents());
      });
    }

    // images (img + svg image)
    $root.find("img").each((_, el) => {
      const $el = $(el);
      const src = $el.attr("src");
      if (!src || /^(https?:|data:)/.test(src)) return;
      const publicPath = copyAsset(resolveHref(file, src));
      if (publicPath) $el.attr("src", publicPath);
      else $el.remove();
    });
    $root.find("image").each((_, el) => {
      const $el = $(el);
      const href = $el.attr("xlink:href") ?? $el.attr("href");
      if (!href || /^(https?:|data:)/.test(href)) return;
      const publicPath = copyAsset(resolveHref(file, href));
      if (publicPath) {
        $el.replaceWith(`<img src="${publicPath}" alt=""/>`);
      }
    });

    // internal links → /read/<slug>/<n>#frag ; dead links unwrapped
    $root.find("a[href]").each((_, el) => {
      const $el = $(el);
      const href = $el.attr("href");
      if (/^(https?:|mailto:)/.test(href)) {
        $el.attr("target", "_blank");
        $el.attr("rel", "noreferrer");
        return;
      }
      if (href.startsWith("#")) return; // same page fragment
      const target = resolveHref(file, href);
      const frag = href.split("#")[1];
      const targetPage = fileToPage.get(target);
      if (targetPage) {
        $el.attr("href", `/read/${slug}/${targetPage}${frag ? `#${frag}` : ""}`);
      } else {
        $el.replaceWith($el.html() ?? "");
      }
    });

    // footnote-ish anchors → data-type="noteref" for the popover
    $root.find("a").each((_, el) => {
      const $el = $(el);
      const epubType = $el.attr("epub:type") ?? "";
      const cls = $el.attr("class") ?? "";
      if (/noteref/.test(epubType) || /footnote-?ref|noteref/.test(cls)) {
        $el.attr("data-type", "noteref");
      }
    });

    // ensure headings have ids (section nav, search anchors, deep links)
    const seenIds = new Set();
    $root.find("h1, h2, h3").each((_, el) => {
      const $el = $(el);
      if ($el.attr("id")) return;
      let id = slugifyId($el.text());
      let i = 2;
      while (seenIds.has(id)) id = `${slugifyId($el.text())}-${i++}`;
      seenIds.add(id);
      $el.attr("id", id);
    });

    parts.push($root.html() ?? "");
  }

  let fragment = parts.join("\n");

  // make sure the page opens with a heading
  if (!/<h[12][\s>]/.test(fragment.slice(0, 2000))) {
    fragment = `<h1>${escapeHtml(page.title)}</h1>\n${fragment}`;
  }

  const fileName = `ch${String(n).padStart(2, "0")}.html`;
  fs.writeFileSync(path.join(CONTENT_DIR, "chapters", fileName), fragment);
  manifestChapters.push({ n, title: cleanTitle(page.title), file: fileName });
});

function escapeHtml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function cleanTitle(t) {
  return t.replace(/^(chapter|appendix)\s+[\dA-Z]+[.:]?\s*/i, "").trim();
}

const bookManifest = {
  slug,
  title,
  author,
  source: path.basename(epubPath),
  chapters: manifestChapters,
};
fs.writeFileSync(
  path.join(CONTENT_DIR, "manifest.json"),
  JSON.stringify(bookManifest, null, 2),
);

console.log(
  `${slug}: ${manifestChapters.length} pages, ${copiedAssets.size} assets — "${title}" by ${author || "?"}`,
);
manifestChapters.forEach((c) => console.log(`  ${String(c.n).padStart(2)} ${c.title}`));
