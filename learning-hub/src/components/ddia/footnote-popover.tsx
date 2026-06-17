"use client";

import { useEffect, useRef, useState } from "react";

type PopoverState = {
  html: string;
  x: number;
  y: number;
  below: boolean;
};

/**
 * Click a footnote / citation marker (`a[data-type="noteref"]`) and the target
 * footnote is shown in a floating card next to the marker instead of jumping
 * to the bottom of the chapter.
 */
export function FootnotePopover() {
  const [state, setState] = useState<PopoverState | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      const target = event.target as HTMLElement | null;

      if (cardRef.current?.contains(target)) return;

      const ref = target?.closest<HTMLAnchorElement>('a[data-type="noteref"]');
      if (!ref || !ref.closest(".book-content")) {
        setState(null);
        return;
      }

      event.preventDefault();
      const hash = ref.getAttribute("href")?.split("#")[1];
      const note = hash ? document.getElementById(hash) : null;
      if (!note) return;

      const rect = ref.getBoundingClientRect();
      const below = rect.bottom < window.innerHeight * 0.6;

      setState((current) =>
        current && current.x === rect.left && current.y === rect.bottom
          ? null
          : {
              html: note.innerHTML,
              x: Math.min(rect.left, window.innerWidth - 416),
              y: below ? rect.bottom + 8 : rect.top - 8,
              below,
            },
      );
    }

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setState(null);
    }

    const onScrollOrResize = () => setState(null);

    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onScrollOrResize);
    document.addEventListener("scroll", onScrollOrResize, {
      capture: true,
      passive: true,
    });
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onScrollOrResize);
      document.removeEventListener("scroll", onScrollOrResize, {
        capture: true,
      });
    };
  }, []);

  if (!state) return null;

  return (
    <div
      ref={cardRef}
      role="note"
      className="footnote-popover fixed z-50 max-w-[25rem] rounded-xl border bg-popover px-4 py-3 text-sm leading-relaxed text-popover-foreground shadow-lg"
      style={{
        left: Math.max(12, state.x),
        top: state.below ? state.y : undefined,
        bottom: state.below ? undefined : window.innerHeight - state.y,
      }}
      dangerouslySetInnerHTML={{ __html: state.html }}
    />
  );
}
