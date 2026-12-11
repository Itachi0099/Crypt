import { fileURLToPath } from "node:url";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  distDir: process.env.CRYPT_NEXT_DIST_DIR || ".next",
  outputFileTracingRoot: fileURLToPath(new URL("../../", import.meta.url)),
  serverExternalPackages: ["ffmpeg-static"],
  outputFileTracingIncludes: {
    "/api/investigations": ["./node_modules/ffmpeg-static/ffmpeg"],
    "/api/investigations/**": ["./node_modules/ffmpeg-static/ffmpeg"],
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
