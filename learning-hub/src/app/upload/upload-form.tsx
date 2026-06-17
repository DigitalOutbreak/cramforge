"use client";

import { FormEvent, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, FileUp, Loader2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GenerateStudyMaterialsButton } from "@/components/study/generate-study-materials-button";
import { cn } from "@/lib/utils";

type UploadResult = {
  slug: string;
  title: string;
  author?: string;
  chapters: number;
  studyPackPath?: string;
};

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
}

export function UploadForm() {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [slug, setSlug] = useState("");
  const [status, setStatus] = useState<
    { kind: "idle" } | { kind: "loading" } | { kind: "error"; message: string } | { kind: "done"; result: UploadResult }
  >({ kind: "idle" });

  const suggestedSlug = useMemo(() => {
    const base = title || file?.name.replace(/\.epub$/i, "") || "";
    return slugify(base);
  }, [file, title]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) {
      setStatus({ kind: "error", message: "Choose an EPUB file first." });
      return;
    }

    const data = new FormData();
    data.set("file", file);
    data.set("slug", slug || suggestedSlug);
    if (title.trim()) data.set("title", title.trim());
    if (author.trim()) data.set("author", author.trim());

    setStatus({ kind: "loading" });
    const response = await fetch("/api/books/import", {
      method: "POST",
      body: data,
    });
    const payload = await response.json();
    if (!response.ok) {
      setStatus({
        kind: "error",
        message: payload?.error || "Import failed.",
      });
      return;
    }
    setStatus({ kind: "done", result: payload as UploadResult });
  }

  return (
    <form onSubmit={onSubmit} className="rounded-lg border bg-card/35 p-5">
      <div className="grid gap-5">
        <label className="grid gap-2">
          <span className="text-sm font-medium">EPUB file</span>
          <Input
            type="file"
            accept=".epub,application/epub+zip"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-2">
            <span className="text-sm font-medium">Title override</span>
            <Input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Optional"
            />
          </label>
          <label className="grid gap-2">
            <span className="text-sm font-medium">Author override</span>
            <Input
              value={author}
              onChange={(event) => setAuthor(event.target.value)}
              placeholder="Optional"
            />
          </label>
        </div>

        <label className="grid gap-2">
          <span className="text-sm font-medium">Library slug</span>
          <Input
            value={slug}
            onChange={(event) => setSlug(slugify(event.target.value))}
            placeholder={suggestedSlug || "book-slug"}
          />
          <span className="text-xs leading-5 text-muted-foreground">
            Used in URLs like /read/{slug || suggestedSlug || "book-slug"}.
          </span>
        </label>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="submit"
            disabled={status.kind === "loading"}
            className="min-h-11 gap-2"
          >
            {status.kind === "loading" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <FileUp className="size-4" />
            )}
            Import EPUB
          </Button>
          <Link
            href="/read"
            className={cn(buttonVariants({ variant: "ghost" }), "min-h-11")}
          >
            Open library
          </Link>
        </div>

        {status.kind === "error" && (
          <p className="rounded-md border border-destructive/35 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {status.message}
          </p>
        )}

        {status.kind === "done" && (
          <div className="rounded-md border bg-background px-3 py-3">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[var(--accent-link)]" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{status.result.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {status.result.chapters} chapters imported
                  {status.result.author ? ` · ${status.result.author}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <GenerateStudyMaterialsButton
                  book={status.result.slug}
                  size="sm"
                  variant="outline"
                />
                <Link
                  href={`/read/${status.result.slug}`}
                  className={cn(buttonVariants({ size: "sm" }), "gap-1.5")}
                >
                  Read
                  <ArrowRight className="size-4" />
                </Link>
              </div>
            </div>
            {status.result.studyPackPath && (
              <p className="mt-3 rounded-md bg-muted/35 px-3 py-2 font-mono text-xs text-muted-foreground">
                Markdown pack: {status.result.studyPackPath}
              </p>
            )}
          </div>
        )}
      </div>
    </form>
  );
}
