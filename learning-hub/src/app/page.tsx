import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  FileUp,
  Library,
  NotebookPen,
  Search,
  Sparkles,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { catalog } from "@/lib/books/catalog";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "CramForge",
  description: "A reusable study library for importing books and reviewing them.",
};

const capabilities = [
  {
    label: "Import",
    body: "Upload a DRM-free EPUB and turn it into readable chapters.",
    Icon: FileUp,
  },
  {
    label: "Read",
    body: "Use the focused reader with search, highlights, and progress tracking.",
    Icon: BookOpen,
  },
  {
    label: "Review",
    body: "Keep study notes, marks, and generated study scaffolds close to the text.",
    Icon: NotebookPen,
  },
];

export default function Home() {
  const totalChapters = catalog.reduce(
    (sum, book) => sum + book.chapters.length,
    0,
  );
  const latestBook = catalog[0];

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <div className="mx-auto max-w-6xl px-5 pb-20">
        <header className="flex min-h-14 flex-wrap items-center justify-between gap-3 border-b py-3">
          <Link href="/" className="flex min-h-11 items-center gap-2 pr-2">
            <span className="flex size-8 items-center justify-center rounded-lg border bg-card">
              <Sparkles className="size-4 text-[var(--accent-link)]" />
            </span>
            <span className="text-sm font-semibold">CramForge</span>
          </Link>
          <nav className="flex items-center gap-1">
            <Link
              href="/read"
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                "min-h-11 gap-1.5 px-3",
              )}
            >
              <Library className="size-4" />
              Library
            </Link>
            <Link
              href="/upload"
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                "min-h-11 gap-1.5 px-3",
              )}
            >
              <FileUp className="size-4" />
              Upload
            </Link>
          </nav>
        </header>

        <main>
          <section className="grid gap-8 border-b py-12 lg:grid-cols-[1.05fr_0.95fr] lg:py-16">
            <div className="min-w-0">
              <span className="eyebrow">Reusable study library</span>
              <h1 className="mt-5 max-w-3xl text-4xl font-bold leading-[1.08] sm:text-5xl">
                Bring your own books and turn them into a focused study space.
              </h1>
              <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted-foreground">
                Start with a clean library, import EPUBs, read chapter by
                chapter, search the text, and build review material around the
                source instead of scattered notes.
              </p>
              <div className="mt-7 flex flex-wrap gap-2">
                <Link
                  href="/upload"
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "min-h-11 gap-2 px-4",
                  )}
                >
                  <FileUp className="size-4" />
                  Upload EPUB
                </Link>
                <Link
                  href="/read"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "lg" }),
                    "min-h-11 gap-2 px-4",
                  )}
                >
                  Open library
                  <ArrowRight className="size-4" />
                </Link>
              </div>
            </div>

            <div className="min-w-0 self-end overflow-hidden rounded-lg border bg-card/40">
              <div className="px-5 py-5">
                <div className="flex items-center gap-2">
                  <Library className="size-4 text-[var(--accent-link)]" />
                  <span className="eyebrow">Library status</span>
                </div>
                <h2 className="mt-3 text-xl font-semibold">
                  {catalog.length
                    ? `${catalog.length} imported book${catalog.length === 1 ? "" : "s"}`
                    : "Ready for your first book"}
                </h2>
                <p className="mt-2 max-w-prose text-sm leading-6 text-muted-foreground">
                  {catalog.length
                    ? `${totalChapters} chapters are available across the current library.`
                    : "The starter ships without bundled books. Upload a DRM-free EPUB to create the first reader entry."}
                </p>
              </div>

              <Link
                href={latestBook ? `/read/${latestBook.slug}` : "/upload"}
                className="group flex min-h-14 items-center justify-between gap-4 border-t px-5 py-3 transition-colors hover:bg-muted/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">
                    {latestBook ? "Continue setup" : "First step"}
                  </span>
                  <span className="mt-0.5 block truncate text-sm text-muted-foreground">
                    {latestBook ? latestBook.title : "Import a study book"}
                  </span>
                </span>
                <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </section>

          <section className="grid gap-6 border-b py-14 md:grid-cols-3">
            {capabilities.map(({ label, body, Icon }) => (
              <div key={label} className="min-w-0 rounded-lg border bg-card/35 p-5">
                <Icon className="size-5 text-[var(--accent-link)]" />
                <h2 className="mt-4 text-lg font-semibold">{label}</h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {body}
                </p>
              </div>
            ))}
          </section>

          <section className="grid gap-6 pt-14 md:grid-cols-[1fr_auto] md:items-center">
            <div>
              <span className="eyebrow">Study workflow</span>
              <h2 className="mt-3 text-2xl font-bold">
                A clean base for exams, certifications, or any structured topic.
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                Use it for insurance exams, licensing guides, textbooks, or
                internal training. The app is intentionally empty until the user
                imports their own material.
              </p>
            </div>
            <Link
              href="/read"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "min-h-11 gap-2 px-4",
              )}
            >
              <Search className="size-4" />
              Browse library
            </Link>
          </section>
        </main>
      </div>
    </div>
  );
}
