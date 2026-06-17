import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const execFileAsync = promisify(execFile);

function cleanSlug(value: FormDataEntryValue | null) {
  const slug = String(value || "")
    .toLowerCase()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);

  if (!slug) throw new Error("A URL slug is required.");
  return slug;
}

function optionalString(value: FormDataEntryValue | null) {
  const text = String(value || "").trim();
  return text || null;
}

export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Missing EPUB file." }, { status: 400 });
    }
    if (!file.name.toLowerCase().endsWith(".epub")) {
      return NextResponse.json(
        { error: "Only .epub files are supported." },
        { status: 400 },
      );
    }

    const slug = cleanSlug(form.get("slug"));
    const title = optionalString(form.get("title"));
    const author = optionalString(form.get("author"));
    const appRoot = process.cwd();
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "cramforge-epub-"));
    const epubPath = path.join(tmpDir, file.name.replace(/[/\\]/g, "-"));

    const buffer = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(epubPath, buffer);

    const ingestArgs = ["scripts/ingest-epub.mjs", epubPath, slug];
    if (title) ingestArgs.push("--title", title);
    if (author) ingestArgs.push("--author", author);

    await execFileAsync(process.execPath, ingestArgs, {
      cwd: appRoot,
      maxBuffer: 1024 * 1024 * 12,
    });
    await execFileAsync(process.execPath, ["scripts/build-catalog.mjs"], {
      cwd: appRoot,
      maxBuffer: 1024 * 1024,
    });
    await execFileAsync(process.execPath, ["scripts/build-study-pack.mjs", slug], {
      cwd: appRoot,
      maxBuffer: 1024 * 1024 * 4,
    });

    await fs.rm(tmpDir, { recursive: true, force: true });

    const manifestPath = path.join(
      appRoot,
      "src",
      "content",
      "books",
      slug,
      "manifest.json",
    );
    const manifest = JSON.parse(await fs.readFile(manifestPath, "utf-8")) as {
      slug: string;
      title: string;
      author?: string;
      chapters: unknown[];
    };

    return NextResponse.json({
      slug: manifest.slug,
      title: manifest.title,
      author: manifest.author,
      chapters: manifest.chapters.length,
      studyPackPath: `study-materials/${manifest.slug}/README.md`,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "The EPUB could not be imported.",
      },
      { status: 500 },
    );
  }
}
