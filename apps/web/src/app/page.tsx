import Link from "next/link";
import { demoEntities, DEMO_SEED_ID } from "@crypt/source-adapters";
import { DemoBadge } from "@/components/DemoBadge";
import { EntitySearch } from "@/components/EntitySearch";
import { browserOwner } from "@/lib/browser-owner";
import { recentInvestigations } from "@/lib/investigations";

export default async function HomePage() {
  const owner = await browserOwner();
  const recent = owner ? await recentInvestigations(owner) : [];
  const featured = demoEntities.filter(({ id }) => [DEMO_SEED_ID, "flood", "silt"].includes(id));

  return (
    <div className="space-y-10">
      <section className="hero panel grid gap-7 lg:grid-cols-[1.1fr_1fr] lg:items-center">
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <span className="section-label">EXCAVATION DASHBOARD</span>
            <DemoBadge />
          </div>
          <h1 className="display-heading">Trace the underground.</h1>
          <p className="max-w-md text-zinc-300">
            Follow obscure releases, producer aliases, and independent label catalogs. Inspect the
            evidence behind each connection.
          </p>
          <Link href="/discover" className="button button-primary">
            Search live music catalogs
          </Link>
        </div>
        <EntitySearch />
      </section>

      <section className="space-y-4" aria-labelledby="starting-points">
        <h2 className="section-title" id="starting-points">
          Starting points
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {featured.map((entity) => (
            <Link
              key={entity.id}
              href={`/investigate?seed=${entity.id}`}
              className="panel panel-link space-y-2"
            >
              <p className="section-label">{entity.type}</p>
              <h3 className="text-lg font-semibold">
                <bdi>{entity.name}</bdi>
              </h3>
              <p className="muted text-sm">{entity.description}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="space-y-4" aria-labelledby="recent-excavations">
        <h2 className="section-title" id="recent-excavations">
          Recent excavations
        </h2>
        {recent.length ? (
          <div className="space-y-2">
            {recent.map((job) => (
              <Link key={job.id} href={`/investigate?run=${job.id}`} className="result-row">
                <bdi>{job.title}</bdi>
                <span className="tag">
                  {job.dataOrigin === "real" ? "Live" : "Demo"} · {job.state.replaceAll("_", " ")} ·{" "}
                  {job.completedTasks} tasks
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="muted">Start an investigation to build your research history.</p>
        )}
      </section>
    </div>
  );
}
