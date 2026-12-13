import type { Metadata } from "next";
import { ArrowRight, ArrowUpRight, Compass } from "lucide-react";
import Link from "next/link";
import { TasteMapStarter } from "@/components/TasteMapStarter";
import "./taste-map.css";

export const metadata: Metadata = { title: "Taste Map · Crypt" };

export default function TasteMapPage() {
  return (
    <div className="taste-page">
      <header className="taste-intro">
        <p className="studio-label">
          <Compass size={15} aria-hidden="true" /> SymphonyGraph
        </p>
        <h1 className="page-title">Taste Map</h1>
        <p>Start with music you know, then find somewhere new to dig. No account needed.</p>
      </header>

      <div className="taste-grid">
        <TasteMapStarter />
        <section className="taste-panel" aria-labelledby="taste-preset-title">
          <p className="studio-label">Curated trail · Experimental electronic</p>
          <h2 id="taste-preset-title">Follow a netlabel</h2>
          <ol className="taste-trail">
            <li>
              <bdi>sgnl_fltr</bdi> · <cite>Mtnada E.P.</cite>
              <a className="studio-link" href="https://archive.org/details/YkYk017">
                Hear the starting release <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            </li>
            <li>
              <bdi>Yuki Yaki</bdi>
              <a className="studio-link" href="https://netlabelarchive.org/2009/07/29/ykyk017/">
                See the label credit <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            </li>
            <li>
              <bdi>Zofa</bdi> · <cite>Private</cite>
              <a className="studio-link" href="https://www.discogs.com/release/604776">
                See the same-label release <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            </li>
          </ol>
          <p>Connected by the label credit, not by a claim that the two releases sound alike.</p>
        </section>
      </div>

      <section className="taste-panel taste-more" aria-labelledby="taste-universe-title">
        <div>
          <h2 id="taste-universe-title">Explore your full music universe</h2>
          <p>Open SymphonyGraph for its 3D presets or import your own CSV or JSON.</p>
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
