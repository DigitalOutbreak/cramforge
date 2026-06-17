import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Library",
  description: "Imported book reader and study library.",
};

export default function ReadLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="ddia-root min-h-dvh bg-background text-foreground">
      {children}
    </div>
  );
}
