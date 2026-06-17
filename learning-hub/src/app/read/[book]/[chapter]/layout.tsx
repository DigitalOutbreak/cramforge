import { ReaderShell } from "@/components/ddia/reader-shell";
import { ImageLightbox } from "@/components/ddia/image-lightbox";

export default function ReaderLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <ReaderShell>{children}</ReaderShell>
      <ImageLightbox />
    </>
  );
}
