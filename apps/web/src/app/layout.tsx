import React from "react";
import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "@fontsource-variable/manrope/wght.css";
import "./globals.css";
import { Navigation } from "../components/Navigation";

const title = "Crypt — Underground music discovery";
const description =
  "Dig for independent artists and releases, follow the evidence, and save what you find.";
const cover = "/art/after-hours-vinyl.webp";
const repository = "https://github.com/Itachi0099/Crypt";
const revision = process.env.CRYPT_SOURCE_REVISION ?? process.env.VERCEL_GIT_COMMIT_SHA;
const sourceUrl =
  revision && /^[0-9a-f]{40}$/.test(revision) ? `${repository}/tree/${revision}` : repository;

export const metadata: Metadata = {
  metadataBase: new URL(
    `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL || "crypt-review.vercel.app"}`
  ),
  title,
  description,
  openGraph: {
    title,
    description,
    siteName: "Crypt",
    type: "website",
    images: [{ url: cover, alt: "Vinyl record in low light" }],
  },
  twitter: { card: "summary_large_image", title, description, images: [cover] },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen flex flex-col antialiased">
        <Navigation />
        <main className="studio-main">{children}</main>
        <footer className="studio-footer">
          <span>AGPL-3.0-only</span>
          <a className="inline-action" href={sourceUrl}>
            Source on GitHub <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        </footer>
      </body>
    </html>
  );
}
