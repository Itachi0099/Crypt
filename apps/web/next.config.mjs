/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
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
