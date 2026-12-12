import { realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const appDir = fileURLToPath(new URL(".", import.meta.url));
const require = createRequire(import.meta.url);
const ffmpegPackageDir = dirname(realpathSync(require.resolve("ffmpeg-static/package.json")));
const ffmpegBinary = relative(appDir, resolve(ffmpegPackageDir, "ffmpeg"));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  distDir: process.env.CRYPT_NEXT_DIST_DIR || ".next",
  outputFileTracingRoot: fileURLToPath(new URL("../../", import.meta.url)),
  serverExternalPackages: ["ffmpeg-static"],
  async headers() {
    return [
      {
        source: "/share/:token",
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
  outputFileTracingIncludes: {
    "/api/investigations": [ffmpegBinary],
    "/api/investigations/**": [ffmpegBinary],
  },
  transpilePackages: [
    "@crypt/core",
    "@crypt/domain",
    "@crypt/database",
    "@crypt/discovery",
    "@crypt/ranking",
    "@crypt/graph",
    "@crypt/source-adapters",
  ],
};

export default nextConfig;
