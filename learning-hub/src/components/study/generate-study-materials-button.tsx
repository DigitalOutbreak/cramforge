"use client";

import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export function GenerateStudyMaterialsButton({
  book,
  className,
  size = "default",
  variant = "outline",
}: {
  book: string | null;
  className?: string;
  size?: "default" | "sm" | "lg";
  variant?: "default" | "outline" | "ghost";
}) {
  const packPath = book
    ? `learning-hub/study-materials/${book}/README.md`
    : "learning-hub/study-materials/<book-slug>/README.md";
  const prompt = book
    ? `Read ${packPath}, then fill in the Markdown study materials for this book. Use the source chapters in learning-hub/study-materials/${book}/chapters/ and generate summaries, key terms, flashcards, quizzes, and cram prompts.`
    : "Open the Markdown study pack for this book and generate summaries, key terms, flashcards, quizzes, and cram prompts.";

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant={variant}
          size={size}
          disabled={!book}
          className={cn("gap-1.5", className)}
        >
          <Sparkles className="size-4" />
          Generate study materials
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Use the Markdown study pack</DialogTitle>
          <DialogDescription>
            Each import creates AI-readable Markdown files. Ask your coding
            agent to read them and generate the study material using its own AI
            provider.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <section className="rounded-lg border bg-muted/25 p-4">
            <h3 className="text-sm font-semibold">Start here</h3>
            <code className="mt-2 block overflow-x-auto rounded-md bg-background px-3 py-2 text-xs">
              {packPath}
            </code>
          </section>

          <section className="rounded-lg border bg-muted/25 p-4">
            <h3 className="text-sm font-semibold">Prompt for your AI agent</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {prompt}
            </p>
          </section>

          <p className="text-xs leading-5 text-muted-foreground">
            No OAuth or built-in API key is required for this starter. The user
            can let their own AI/coding agent read the Markdown pack and write
            the generated content back into the repo.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
