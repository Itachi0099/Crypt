import type { Metadata } from "next";
import { ArrowRight, ArrowUpRight, Compass } from "lucide-react";
import Link from "next/link";
import { TasteMapStarter } from "@/components/TasteMapStarter";
import { netlabelTrail } from "./curated-trail";
import "./taste-map.css";

export const metadata: Metadata = { title: "Taste Map · Crypt" };

export default function TasteMapPage() {
  return (
    <div className="taste-page">
      <header className="taste-intro">
        <p className="studio-label">
          <Compass size={15} aria-hidden="true" /> CRYPT starter
        </p>
        <h1 className="page-title">Taste Map</h1>
        <p>Start with music you know, then find somewhere new to dig. No account needed.</p>
      </header>

      <div className="taste-grid">
        <TasteMapStarter />
        <section className="taste-panel" aria-labelledby="taste-preset-title">
          <p className="studio-label">Hand-curated · Real catalog records</p>
          <h2 id="taste-preset-title">{netlabelTrail.title}</h2>
          <p>{netlabelTrail.description}</p>
          <ol className="taste-trail">
            {netlabelTrail.steps.map(({ credit, release, evidence, source, href }) => (
              <li key={href}>
                <bdi>{credit}</bdi>
                {release && (
                  <>
                    {" "}
                    · <cite>{release}</cite>
                  </>
                )}
                <p>{evidence}</p>
                <a className="studio-link" href={href}>
                  {source} <ArrowUpRight size={14} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ol>
          <p>{netlabelTrail.takeaway}</p>
          <a
            className="studio-link"
            href="https://github.com/Itachi0099/Crypt/issues/new?template=suggest-source.yml"
          >
            Help improve this trail on GitHub
            <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        </section>
      </div>

      <section className="taste-panel taste-more" aria-labelledby="taste-universe-title">
        <div>
          <h2 id="taste-universe-title">Explore your collection in SymphonyGraph</h2>
          <p>SymphonyGraph is a separate app for 3D presets and CSV or JSON imports.</p>
        </div>
        <a className="studio-link" href="https://music-taste-graph.vercel.app/">
          Open SymphonyGraph <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </section>

      <Link className="studio-link" href="/discover">
        Go straight to live discovery <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </div>
  );
}
