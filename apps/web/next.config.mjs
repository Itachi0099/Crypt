/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  distDir: process.env.CRYPT_NEXT_DIST_DIR || ".next",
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
