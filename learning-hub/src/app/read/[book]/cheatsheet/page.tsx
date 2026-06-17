import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, BookOpen } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { CheatsheetBrowser } from "@/components/ddia/cheatsheet-browser";
import { ReadingSettings } from "@/components/ddia/reading-settings";
import { getBook } from "@/lib/books/catalog";
import { hasBookCheatsheet } from "@/lib/books/cheatsheets";
import { cn } from "@/lib/utils";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ book: string }>;
}): Promise<Metadata> {
  const { book: slug } = await params;
  const book = getBook(slug);
  return { title: book ? `Cheatsheet — ${book.title}` : "Cheatsheet" };
}

export default async function BookCheatsheetPage({
  params,
}: {
  params: Promise<{ book: string }>;
}) {
  const { book: slug } = await params;
  const book = getBook(slug);
  if (!book || !hasBookCheatsheet(slug)) notFound();

  return (
    <div className="mx-auto max-w-4xl px-5 pb-12">
      <header className="flex h-14 items-center justify-between">
        <div className="flex min-w-0 items-center gap-2">
          <Link
            href={`/read/${slug}`}
            className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "gap-1.5")}
          >
            <ArrowLeft className="size-4" />
            Book
          </Link>
          <span className="truncate text-sm font-semibold tracking-tight">
            {book.title}
          </span>
          <span className="hidden text-sm text-muted-foreground sm:inline">
            / Cheatsheet
          </span>
        </div>
        <div className="flex items-center gap-1">
          <Link
            href={`/read/${slug}/${book.chapters[0]?.n ?? 1}`}
            className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "gap-1.5")}
          >
            <BookOpen className="size-4" /> Read
          </Link>
          <ReadingSettings />
        </div>
      </header>
      <div className="pt-2">
        <CheatsheetBrowser book={slug} />
      </div>
    </div>
  );
}
