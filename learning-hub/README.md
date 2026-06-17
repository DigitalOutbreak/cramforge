# CramForge App

The Next.js app for CramForge. It starts with no bundled books. Users import
their own DRM-free EPUB files, then read them through the chapter reader with
search, highlights, progress tracking, and Markdown study packs.

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`, then use `/upload` to import the first EPUB.

## Import from the command line

```bash
npm run ingest:epub -- "/path/to/book.epub" book-slug --title "Book Title" --author "Author"
npm run catalog
npm run study-pack -- book-slug
```

The importer writes:

- `src/content/books/<slug>/manifest.json`
- `src/content/books/<slug>/chapters/chNN.html`
- `public/books/<slug>/assets/*`
- `study-materials/<slug>/README.md`
- `study-materials/<slug>/chapters/chNN.md`
- `study-materials/<slug>/study-guide.md`

## Generate study material with your AI agent

After importing a book, open:

```text
study-materials/<slug>/README.md
```

Ask your coding agent to read the Markdown study pack and fill in
`study-materials/<slug>/study-guide.md` with summaries, key terms, flashcards,
quiz questions, and cram notes. This starter does not require OAuth or a baked-in
AI provider. The person cloning it can use whatever AI/coding agent they already
work with.

## Package for a topic

Keep the base empty for a generic template, or add optional tracks in
`src/lib/books/curriculum.ts` for a domain-specific version such as insurance
exam prep.
