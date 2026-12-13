"use client";

import { Archive, Disc3 } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/discover", name: "Live discovery" },
  { href: "/taste-map", name: "Taste Map" },
  { href: "/investigate", name: "Investigate" },
  { href: "/graph", name: "Graph" },
];

export function Navigation() {
  const pathname = usePathname();
  return (
    <header className="studio-header">
      <div className="studio-nav">
        <Link
          href="/"
          className="studio-brand"
          aria-label="CRYPT dashboard"
          aria-current={pathname === "/" ? "page" : undefined}
        >
          <Disc3 size={24} strokeWidth={1.55} aria-hidden="true" />
          <span>CRYPT</span>
        </Link>
        <nav aria-label="Main Navigation" className="studio-nav-links">
          {links.map(({ href, name }) => (
            <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}>
              {name}
            </Link>
          ))}
        </nav>
        <Link
          href="/vault"
          className="studio-nav-vault"
          aria-current={pathname === "/vault" ? "page" : undefined}
        >
          <Archive size={15} aria-hidden="true" /> Vault
        </Link>
      </div>
    </header>
  );
}
