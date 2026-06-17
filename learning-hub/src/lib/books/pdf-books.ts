export type PdfBook = {
  slug: string;
  title: string;
  author: string;
  file: string;
};

// EPUB import is the default reusable path. Add PDF entries here only when a
// package needs bundled PDFs available through the PDF reader.
export const pdfBooks: PdfBook[] = [];

export function getPdfBook(slug: string): PdfBook | undefined {
  return pdfBooks.find((b) => b.slug === slug);
}
