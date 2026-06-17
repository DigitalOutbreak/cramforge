export type CurriculumEntry =
  | { kind: "book"; slug: string; note?: string }
  | { kind: "pdf"; title: string; author?: string; note?: string }
  | { kind: "pdfbook"; slug: string; note?: string }
  | { kind: "external"; title: string; href: string; note?: string }
  | { kind: "wanted"; title: string; author?: string; note?: string };

export type Track = {
  id: string;
  name: string;
  blurb: string;
  entries: CurriculumEntry[];
};

// Optional starter hook. Add custom tracks here when packaging a domain-specific
// version, or leave it empty and the library will list imported books directly.
export const tracks: Track[] = [];
