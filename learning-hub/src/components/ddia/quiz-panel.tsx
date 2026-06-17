"use client";

import { useEffect, useMemo, useState } from "react";
import confetti from "canvas-confetti";
import { Check, CheckCircle2, Circle, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  bookCheat,
  chapterCheat,
  type SourceMeta,
  type Term,
} from "@/lib/books/cheatsheets";
import {
  chapterDisplayTitle,
  chapterLongLabel,
  getBookChapter,
} from "@/lib/books/catalog";
import { cn } from "@/lib/utils";

type QuizCard =
  | {
      id: string;
      kind: "mcq";
      tag: string;
      source: SourceMeta;
      prompt: string;
      choices: string[];
      answer: string;
      explanation?: string;
    }
  | {
      id: string;
      kind: "reveal";
      tag: string;
      source: SourceMeta;
      prompt: string;
      back: string;
    };

type QuizProgress = {
  seed: string;
  current: number;
  mcqCorrect: number;
  mcqAnswered: number;
  selfGotIt: number;
  selfAnswered: number;
};

const CARD_TYPE_COPY: Record<string, { label: string; description: string }> = {
  Term: {
    label: "Term",
    description: "Multiple choice vocabulary from this chapter.",
  },
  Explain: {
    label: "Explain",
    description: "Say the idea in your own words, then reveal.",
  },
  "Trade-off": {
    label: "Trade-off",
    description: "Name when each design choice wins or fails.",
  },
  Apply: {
    label: "Apply",
    description: "Connect a technique to a real system decision.",
  },
  Pitfall: {
    label: "Pitfall",
    description: "Spot a common mistake or failure mode.",
  },
  Recall: {
    label: "Recall",
    description: "Closed-book fact check.",
  },
};

function hashString(value: string) {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRandom(seed: string) {
  let state = hashString(seed) || 1;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function pickDistractors(
  pool: Term[],
  correct: Term,
  count: number,
  random: () => number,
  answerKey: (term: Term) => string,
) {
  const seen = new Set([answerKey(correct).trim().toLowerCase()]);
  const out: Term[] = [];
  for (const term of shuffle(
    pool.filter((t) => t.term !== correct.term),
    random,
  )) {
    const key = answerKey(term).trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(term);
    if (out.length >= count) break;
  }
  return out;
}

function choiceList(values: string[], random: () => number) {
  const seen = new Set<string>();
  return shuffle(
    values.filter((value) => {
      const key = value.trim().toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    }),
    random,
  );
}

function sourceForChapter(book: string, chapter: number): SourceMeta {
  const meta = getBookChapter(book, chapter);
  return {
    scope: "chapter",
    chapter,
    label: meta ? chapterLongLabel(meta) : `Ch ${chapter}`,
    detail: meta ? chapterDisplayTitle(meta) : `Chapter ${chapter}`,
  };
}

function sourceText(source: SourceMeta) {
  return [source.label, source.detail].filter(Boolean).join(" · ");
}

function buildDeck(book: string, chapter: number, seed: string): QuizCard[] {
  const data = bookCheat(book);
  const d = chapterCheat(book, chapter);
  if (!d) return [];
  const random = seededRandom(seed);
  const source = sourceForChapter(book, chapter);

  // distractor pool: this chapter's terms, padded from the book glossary
  const pool = [...d.key_terms];
  for (const g of data?.synthesis.glossary ?? []) {
    if (pool.length >= 12) break;
    if (!pool.some((t) => t.term === g.term)) pool.push(g);
  }

  const termCards = d.key_terms.map((term): QuizCard => {
    const definitionDistractors = pickDistractors(
      pool,
      term,
      3,
      random,
      (t) => t.definition,
    );
    const termDistractors = pickDistractors(pool, term, 3, random, (t) => t.term);
    return random() < 0.5
      ? {
          id: `term-definition:${term.term}`,
          kind: "mcq",
          tag: "Term",
          source,
          prompt: `Which definition matches “${term.term}”?`,
          choices: choiceList([
            term.definition,
            ...definitionDistractors.map((t) => t.definition),
          ], random),
          answer: term.definition,
          explanation: `${term.term}: ${term.definition}`,
        }
      : {
          id: `term-name:${term.term}`,
          kind: "mcq",
          tag: "Term",
          source,
          prompt: term.definition,
          choices: choiceList([term.term, ...termDistractors.map((t) => t.term)], random),
          answer: term.term,
          explanation: `${term.term}: ${term.definition}`,
        };
  });

  const ideaCards = d.big_ideas.map(
    (idea): QuizCard => ({
      id: `idea:${idea.heading}`,
      kind: "reveal",
      tag: "Explain",
      source,
      prompt: idea.heading,
      back: idea.explanation,
    }),
  );

  const tradeoffCards = d.tradeoffs.map(
    (t): QuizCard => ({
      id: `tradeoff:${t.decision}`,
      kind: "reveal",
      tag: "Trade-off",
      source,
      prompt: `${t.decision} — when do you pick which?`,
      back: t.options,
    }),
  );

  const techniqueCards = d.techniques.map(
    (technique): QuizCard => ({
      id: `technique:${technique.name}`,
      kind: "reveal",
      tag: "Apply",
      source,
      prompt: `${technique.name} — when would you use it?`,
      back: technique.when
        ? `${technique.what} ${technique.when}`
        : technique.what,
    }),
  );

  const gotchaCards = d.gotchas.map(
    (gotcha, index): QuizCard => ({
      id: `pitfall:${index}:${gotcha}`,
      kind: "reveal",
      tag: "Pitfall",
      source,
      prompt: "What is the pitfall here, and how would you avoid it?",
      back: gotcha,
    }),
  );

  const factCards = d.exam_facts.map(
    (fact, index): QuizCard => ({
      id: `fact:${index}:${fact}`,
      kind: "reveal",
      tag: "Recall",
      source,
      prompt: "Recall checkpoint",
      back: fact,
    }),
  );

  return shuffle([
    ...termCards,
    ...ideaCards,
    ...tradeoffCards,
    ...techniqueCards,
    ...gotchaCards,
    ...factCards,
  ], random).slice(0, 18);
}

function bestScoreKey(book: string, chapter: number) {
  return `book-quiz-best:${book}:ch${chapter}`;
}

function roundKey(book: string, chapter: number) {
  return `book-quiz-round:${book}:ch${chapter}`;
}

function fallbackSeed(book: string | null, chapter: number | null) {
  return `initial:${book ?? "book"}:ch${chapter ?? 0}`;
}

function createRoundSeed(book: string, chapter: number) {
  const randomPart =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}:${performance.now().toString(36)}`;
  return `${book}:ch${chapter}:${randomPart}`;
}

function initialProgress(book: string | null, chapter: number | null): QuizProgress {
  return {
    seed: fallbackSeed(book, chapter),
    current: 0,
    mcqCorrect: 0,
    mcqAnswered: 0,
    selfGotIt: 0,
    selfAnswered: 0,
  };
}

function newProgress(book: string, chapter: number): QuizProgress {
  return {
    ...initialProgress(book, chapter),
    seed: createRoundSeed(book, chapter),
  };
}

function loadProgress(book: string, chapter: number): QuizProgress | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(roundKey(book, chapter));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<QuizProgress>;
    if (typeof parsed.seed !== "string") return null;
    return {
      seed: parsed.seed,
      current: Math.max(0, Number(parsed.current) || 0),
      mcqCorrect: Math.max(0, Number(parsed.mcqCorrect) || 0),
      mcqAnswered: Math.max(0, Number(parsed.mcqAnswered) || 0),
      selfGotIt: Math.max(0, Number(parsed.selfGotIt) || 0),
      selfAnswered: Math.max(0, Number(parsed.selfAnswered) || 0),
    };
  } catch {
    return null;
  }
}

function savedOrNewProgress(book: string | null, chapter: number | null) {
  if (book === null || chapter === null) return initialProgress(book, chapter);
  return loadProgress(book, chapter) ?? newProgress(book, chapter);
}

function readBestScore(book: string, chapter: number, currentScore: number) {
  if (typeof window === "undefined") return currentScore;
  try {
    const prev = Number(window.localStorage.getItem(bestScoreKey(book, chapter)));
    return Math.max(prev || 0, currentScore);
  } catch {
    return currentScore;
  }
}

export function QuizPanel({
  book,
  chapter,
}: {
  book: string | null;
  chapter: number | null;
}) {
  const [progress, setProgress] = useState<QuizProgress>(() =>
    savedOrNewProgress(book, chapter),
  );
  const [picked, setPicked] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);

  const deck = useMemo(
    () =>
      book === null || chapter === null
        ? []
        : buildDeck(book, chapter, progress.seed),
    [book, chapter, progress.seed],
  );

  useEffect(() => {
    if (book === null || chapter === null || !deck.length) return;
    const clamped = Math.min(progress.current, deck.length);
    try {
      window.localStorage.setItem(
        roundKey(book, chapter),
        JSON.stringify({ ...progress, current: clamped }),
      );
    } catch {}
  }, [book, chapter, deck.length, progress]);

  function newRound() {
    if (book === null || chapter === null) return;
    setProgress(newProgress(book, chapter));
    setPicked(null);
    setRevealed(false);
  }

  const done = deck.length > 0 && progress.current >= deck.length;
  const safeCurrent = Math.min(progress.current, Math.max(0, deck.length - 1));
  const currentCard = deck[safeCurrent];
  const totalGotIt = progress.mcqCorrect + progress.selfGotIt;
  const totalAnswered = progress.mcqAnswered + progress.selfAnswered;

  useEffect(() => {
    if (book === null || chapter === null || !done) return;
    try {
      const prev = Number(window.localStorage.getItem(bestScoreKey(book, chapter)));
      const next = Math.max(prev || 0, totalGotIt);
      window.localStorage.setItem(bestScoreKey(book, chapter), String(next));
    } catch {}
  }, [book, chapter, done, totalGotIt]);

  useEffect(() => {
    if (done && deck.length && totalGotIt === deck.length) {
      confetti({ particleCount: 120, spread: 75, origin: { y: 0.7 } });
    }
  }, [done, deck, totalGotIt]);

  if (book === null || chapter === null) {
    return (
      <p className="text-sm text-muted-foreground">
        Open a chapter to quiz yourself on it.
      </p>
    );
  }

  if (!deck.length) {
    return (
      <p className="text-sm text-muted-foreground">
        No quiz data for this chapter.
      </p>
    );
  }

  if (done) {
    const perfect = totalGotIt === deck.length;
    const best = readBestScore(book, chapter, totalGotIt);
    return (
      <div className="space-y-4 pb-10 text-center">
        <p className="font-mono text-[0.7rem] uppercase tracking-[0.12em] text-muted-foreground">
          Round complete
        </p>
        <p className="text-4xl font-bold tabular-nums tracking-tight">
          {totalGotIt}
          <span className="text-muted-foreground"> / {deck.length}</span>
        </p>
        <div className="space-y-1 text-sm text-muted-foreground">
          <p>
            MCQ {progress.mcqCorrect}/{progress.mcqAnswered} · Self-grade{" "}
            {progress.selfGotIt}/{progress.selfAnswered}
          </p>
          <p>
            {perfect
              ? "Perfect round. Best score saved."
              : best !== null
                ? `Best for this chapter: ${best}/${deck.length}`
                : null}
          </p>
        </div>
        <Button onClick={newRound} className="gap-1.5">
          <RotateCcw className="size-4" /> New round
        </Button>
      </div>
    );
  }

  const card = currentCard;
  const cardType = CARD_TYPE_COPY[card.tag] ?? {
    label: card.tag,
    description: "Study card from this chapter.",
  };

  function advance(gotIt: boolean) {
    setProgress((p) => ({
      ...p,
      current: p.current + 1,
      mcqCorrect: card.kind === "mcq" && gotIt ? p.mcqCorrect + 1 : p.mcqCorrect,
      mcqAnswered: card.kind === "mcq" ? p.mcqAnswered + 1 : p.mcqAnswered,
      selfGotIt:
        card.kind === "reveal" && gotIt ? p.selfGotIt + 1 : p.selfGotIt,
      selfAnswered: card.kind === "reveal" ? p.selfAnswered + 1 : p.selfAnswered,
    }));
    setPicked(null);
    setRevealed(false);
  }

  return (
    <div className="space-y-3.5 pb-10">
      <div className="rounded-lg border border-border/70 bg-muted/20 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
        <p>
          Saved 18-card mix from this chapter. New round reshuffles it.
        </p>
        <p className="mt-1">
          Term = multiple choice. Explain, Trade-off, Apply, Pitfall, and Recall =
          reveal plus self-grade.
        </p>
      </div>

      <div className="flex items-center justify-between gap-3">
        <span className="rounded-full border border-border/70 bg-muted/35 px-2 py-0.5 font-mono text-[0.68rem] uppercase tracking-[0.12em] text-muted-foreground">
          {cardType.label} · {progress.current + 1}/{deck.length}
        </span>
        <span className="text-xs tabular-nums text-muted-foreground">
          {totalGotIt}/{totalAnswered || deck.length} marked
        </span>
      </div>
      <p className="-mt-2 text-xs leading-relaxed text-muted-foreground">
        {cardType.description} Source: {sourceText(card.source)}.
      </p>

      <div className="h-1 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-[var(--accent-link,theme(colors.teal.600))] transition-all"
          style={{ width: `${(progress.current / deck.length) * 100}%` }}
        />
      </div>

      <div className="rounded-lg border border-border/70 bg-muted/25 px-3 py-2.5">
        <p className="text-sm font-medium leading-relaxed">{card.prompt}</p>
      </div>

      {card.kind === "mcq" ? (
        <div className="space-y-1.5">
          {card.choices.map((choice) => {
            const isPicked = picked === choice;
            const isAnswer = choice === card.answer;
            const answered = picked !== null;
            return (
              <button
                key={choice}
                type="button"
                disabled={answered}
                onClick={() => setPicked(choice)}
                className={cn(
                  "flex w-full items-start gap-2 rounded-md border px-3 py-2 text-left text-sm leading-relaxed transition-colors",
                  !answered && "hover:border-foreground/25 hover:bg-muted/50",
                  answered && isAnswer && "border-green-500/60 bg-green-500/10",
                  answered &&
                    isPicked &&
                    !isAnswer &&
                    "border-red-500/60 bg-red-500/10",
                  answered && !isPicked && !isAnswer && "opacity-50",
                )}
              >
                {answered && isAnswer ? (
                  <Check className="mt-0.5 size-4 shrink-0 text-green-600" />
                ) : answered && isPicked ? (
                  <X className="mt-0.5 size-4 shrink-0 text-red-600" />
                ) : (
                  <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                )}
                <span>{choice}</span>
              </button>
            );
          })}
          {picked !== null && (
            <div className="space-y-2 pt-1">
              {card.explanation && (
                <div className="rounded-md border border-border/70 bg-muted/30 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
                  {card.explanation}
                </div>
              )}
              <Button
                size="sm"
                className="w-full"
                onClick={() => advance(picked === card.answer)}
              >
                Next
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {revealed ? (
            <>
              <div className="rounded-lg border border-border/70 bg-muted/35 px-3.5 py-3 text-sm leading-relaxed text-muted-foreground">
                {card.back}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => advance(false)}
                >
                  Needs review
                </Button>
                <Button size="sm" onClick={() => advance(true)} className="gap-1.5">
                  <CheckCircle2 className="size-4" /> Got it
                </Button>
              </div>
            </>
          ) : (
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => setRevealed(true)}
            >
              Say it out loud, then reveal
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
