import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { PdfReader } from "@/components/ddia/pdf-reader";
import { getPdfBook } from "@/lib/books/pdf-books";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return { title: getPdfBook(slug)?.title ?? "PDF" };
}

export default async function PdfPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!getPdfBook(slug)) notFound();
  return <PdfReader slug={slug} />;
}
