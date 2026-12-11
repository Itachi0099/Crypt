import React from "react";
import type { Metadata } from "next";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "@fontsource-variable/manrope/wght.css";
import "./globals.css";
import { Navigation } from "../components/Navigation";

export const metadata: Metadata = {
  title: "CRYPT — Underground Music Discovery & Research Platform",
  description: "Autonomous music research, cryptic identity resolution, and archival preservation.",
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
