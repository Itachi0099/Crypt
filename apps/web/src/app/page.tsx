import Image from "next/image";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Disc3,
  Layers3,
  Network,
  Radio,
} from "lucide-react";
import { demoEntities, DEMO_SEED_ID } from "@crypt/source-adapters";
import { EntitySearch } from "@/components/EntitySearch";
import { HomeMotion } from "@/components/HomeMotion";
import { browserOwner } from "@/lib/browser-owner";
import { recentInvestigations } from "@/lib/investigations";
import "./home.css";

const catalogs = ["Discogs", "Bandcamp", "SoundCloud", "MusicBrainz", "Internet Archive", "Audius"];

export default async function HomePage() {
  const owner = await browserOwner();
  const recent = owner ? await recentInvestigations(owner) : [];
  const featured = demoEntities.filter(({ id }) => [DEMO_SEED_ID, "flood", "silt"].includes(id));
  const latest = recent.find((job) => job.completedTasks > 0);

  return (
    <HomeMotion>
      <section className="home-hero" aria-labelledby="home-title">
        <div className="home-hero-media" aria-hidden="true">
          <Image
            src="/art/after-hours-vinyl.webp"
            alt=""
            fill
            sizes="(max-width: 760px) 100vw, 65vw"
            priority
            data-hero-image
          />
        </div>
        <div className="home-hero-content">
          <p className="studio-label" data-hero-copy>
            <Radio size={15} aria-hidden="true" /> Underground music discovery
          </p>
          <h1 id="home-title" data-hero-copy>
            Dig below <em>the surface.</em>
          </h1>
          <p className="home-intro" data-hero-copy>
            Trace obscure releases, follow independent labels, and keep the evidence behind each
            find.
          </p>
          <div className="home-actions" data-hero-copy>
            <Link href="/discover" className="studio-cta">
              Start digging <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <Link href="/taste-map" className="studio-link">
              Explore a taste map <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
            <Link href={latest ? `/graph?run=${latest.id}` : "/graph"} className="studio-link">
              Open discovery graph <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <section className="home-catalogs" aria-label="Supported music sources" data-home-index>
        <p className="studio-label">Dig across</p>
        <ul>
          {catalogs.map((catalog) => (
            <li key={catalog}>{catalog}</li>
          ))}
        </ul>
      </section>

      <div className="home-console">
        <section className="home-index" aria-labelledby="recent-excavations">
          <div className="home-section-heading">
            <div>
              <p className="studio-label">
                <Layers3 size={14} aria-hidden="true" /> Research history
              </p>
              <h2 id="recent-excavations">Recent excavations</h2>
            </div>
            <Link className="studio-link" href="/investigate">
              All runs <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </div>
          {recent.length ? (
            <ul className="home-runs">
              {recent.slice(0, 6).map((job) => (
                <li key={job.id}>
                  <Link
                    href={
                      job.completedTasks ? `/graph?run=${job.id}` : `/investigate?run=${job.id}`
                    }
                  >
                    <span className="home-run-icon" aria-hidden="true">
                      <Network size={18} strokeWidth={1.4} />
                    </span>
                    <span className="home-run-title">
                      <bdi>{job.title}</bdi>
                      <small>
                        {job.dataOrigin === "real" ? "Live catalog" : "Demo"} ·{" "}
                        {job.state.replaceAll("_", " ")}
                      </small>
                    </span>
                    <ArrowUpRight size={17} aria-hidden="true" className="home-run-arrow" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="home-index-empty">Your excavations will appear here.</p>
          )}
        </section>
        <section className="home-index home-demo" aria-labelledby="starting-points">
          <div className="home-section-heading">
            <div>
              <p className="studio-label">
                <Disc3 size={14} aria-hidden="true" /> Demo catalog
              </p>
              <h2 id="starting-points">Try an excavation</h2>
            </div>
            <ArrowDownRight aria-hidden="true" size={21} />
          </div>
          <EntitySearch />
          <div className="home-demo-seeds">
            {featured.map((entity) => (
              <Link key={entity.id} href={`/investigate?seed=${entity.id}`}>
                <bdi>{entity.name}</bdi>
                <ArrowUpRight size={13} aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
      </div>
    </HomeMotion>
  );
}
