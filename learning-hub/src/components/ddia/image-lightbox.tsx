"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";

type Active = { src: string; alt: string } | null;

/**
 * Opens any image inside `.book-content` in a lightbox.
 * Uses event delegation so it works on raw HTML injected via dangerouslySetInnerHTML.
 */
export function ImageLightbox() {
  const [active, setActive] = useState<Active>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const img = target.closest("img");
      if (!img) return;
      if (!img.closest(".book-content")) return;
      e.preventDefault();
      setActive({
        src: (img as HTMLImageElement).currentSrc || (img as HTMLImageElement).src,
        alt: (img as HTMLImageElement).alt || "",
      });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActive(null);
    };
    document.addEventListener("keydown", onKey);
    // lock body scroll while open
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [active]);

  if (!active) return null;

  return (
    <div
      className="lb-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Image viewer"
      onClick={() => setActive(null)}
    >
      <button
        className="lb-close"
        aria-label="Close image"
        onClick={(e) => {
          e.stopPropagation();
          setActive(null);
        }}
      >
        <X className="size-5" />
      </button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={active.src} alt={active.alt} />
      {active.alt && <p className="lb-cap">{active.alt}</p>}
    </div>
  );
}
