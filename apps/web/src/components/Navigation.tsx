"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function Navigation() {
  const live = usePathname() === "/discover";
  return (
    <header className="border-b border-zinc-800 bg-zinc-950/90 backdrop-blur sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-14 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center space-x-4">
          <Link
            href="/"
            className="flex items-center space-x-2 font-mono font-bold tracking-widest text-lg text-zinc-100 hover:text-green-400 transition-colors"
          >
            <span>CRYPT</span>
          </Link>
        </div>

        <nav
          aria-label="Main Navigation"
          className="flex items-center flex-wrap gap-x-4 gap-y-1 text-sm font-mono"
        >
          <Link
            href="/discover"
            aria-current={live ? "page" : undefined}
            className="text-emerald-300 hover:text-emerald-100"
          >
            Live discovery
          </Link>
          <Link
            href="/"
            className="text-zinc-300 hover:text-zinc-100 transition-colors focus:outline-none focus:ring-1 focus:ring-green-400"
          >
            Dashboard
          </Link>
          <Link
            href="/investigate"
            className="text-zinc-400 hover:text-zinc-100 transition-colors focus:outline-none focus:ring-1 focus:ring-green-400"
          >
            Investigate
          </Link>
          <Link
            href="/graph"
            className="text-zinc-400 hover:text-zinc-100 transition-colors focus:outline-none focus:ring-1 focus:ring-green-400"
          >
            Graph
          </Link>
          <Link
            href="/vault"
            className="text-zinc-400 hover:text-zinc-100 transition-colors focus:outline-none focus:ring-1 focus:ring-green-400"
          >
            Vault
          </Link>
        </nav>
      </div>
    </header>
  );
}
