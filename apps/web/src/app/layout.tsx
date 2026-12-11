import React from "react";
import type { Metadata } from "next";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "@fontsource-variable/manrope/wght.css";
import "./globals.css";
import { Navigation } from "../components/Navigation";

const title = "Crypt — Underground music discovery";
const description =
  "Dig for independent artists and releases, follow the evidence, and save what you find.";
const cover = "/art/after-hours-vinyl.webp";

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
      </body>
    </html>
  );
}
