import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const appRoot = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  ...(process.env.VERCEL
    ? {}
    : {
        turbopack: {
          root: appRoot,
        },
      }),
  outputFileTracingExcludes: {
    "/ddia/audio/[file]": [
      "/Users/joeyalvarado/Documents/Books Media/Books/DDIA/web/public/audio/**/*",
    ],
  },
};

export default nextConfig;
