import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, BookOpen, FileUp } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { UploadForm } from "@/app/upload/upload-form";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Upload EPUB",
  description: "Import a DRM-free EPUB into the study library.",
};

export default function UploadPage() {
  return (
    <div className="mx-auto min-h-dvh max-w-4xl px-5 pb-24">
      <header className="flex h-14 items-center justify-between">
        <Link
          href="/"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "min-h-11 gap-1.5 px-3",
          )}
        >
          <ArrowLeft className="size-4" />
          Home
        </Link>
        <Link
          href="/read"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "min-h-11 gap-1.5 px-3",
          )}
        >
          <BookOpen className="size-4" />
          Library
        </Link>
      </header>

      <main className="py-12">
        <section className="border-b pb-10">
          <div className="flex items-center gap-2">
            <FileUp className="size-4 text-[var(--accent-link)]" />
            <span className="eyebrow">Book import</span>
          </div>
          <h1 className="mt-5 max-w-2xl text-4xl font-bold leading-tight">
            Upload a DRM-free EPUB.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground">
            The importer extracts chapters, copies embedded images, rewrites
            internal links, and updates the local catalog so the book appears in
            the library.
          </p>
        </section>

        <section className="pt-8">
          <UploadForm />
        </section>
      </main>
    </div>
  );
}
