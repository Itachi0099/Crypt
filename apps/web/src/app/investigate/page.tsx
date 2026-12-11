import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Clock3, Layers3, Network } from "lucide-react";
import { ExcavationRefresh } from "@/components/ExcavationRefresh";
import { InvestigationPanel } from "@/components/InvestigationPanel";
import { browserOwner } from "@/lib/browser-owner";
import {
  excavationWorkspace,
  getInvestigation,
  type ExcavationSummary,
} from "@/lib/investigations";
import "./investigate.css";

export const metadata: Metadata = { title: "Your excavations · Crypt" };

const dateLabel = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeZone: "UTC",
});

function ExcavationCard({ run }: { run: ExcavationSummary }) {
  const count = run._count.findings;
  const runUrl = `/investigate?run=${run.id}`;
  const graphUrl = `/graph?run=${run.id}`;
  const date = run.finishedAt ?? run.createdAt;
  return (
    <li className="excavation-card">
      <article>
        <div className="excavation-card-meta">
          <span className="excavation-state" data-state={run.state}>
            {run.state.replaceAll("_", " ")}
          </span>
          <span>{run.dataOrigin === "real" ? "Live catalog" : "Demo"}</span>
          <time dateTime={date.toISOString()}>{dateLabel.format(date)}</time>
        </div>
        <h3>
          <Link href={runUrl}>
            <bdi>{run.title}</bdi>
          </Link>
        </h3>
        {count > 0 && (
          <div className="excavation-card-findings">
            <span>
              {count} {count === 1 ? "finding" : "findings"}
            </span>
            <ul>
              {run.findings.map((finding) => (
                <li key={finding.id}>
                  <bdi>{finding.summaryText}</bdi>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="excavation-card-actions">
          <Link className="inline-action" href={count ? `${runUrl}#findings` : runUrl}>
            {count ? "View findings" : "View run"} <ArrowRight size={14} aria-hidden="true" />
          </Link>
          <Link className="inline-action" href={graphUrl}>
            <Network size={15} aria-hidden="true" /> Open graph
          </Link>
        </div>
      </article>
    </li>
  );
}

export default async function InvestigatePage({
  searchParams,
}: {
  searchParams: Promise<{ seed?: string; run?: string; mode?: string; page?: string }>;
}) {
  const { seed, run, mode, page } = await searchParams;
  if (seed || run || mode === "demo") {
    const owner = run && (await browserOwner());
    const initialJob = owner && run ? await getInvestigation(owner, run) : null;
    return (
      <InvestigationPanel
        key={run ?? seed ?? "demo"}
        seedId={seed}
        runId={run}
        initialJob={initialJob ?? undefined}
      />
    );
  }

  const requestedPage = Number(page);
  const historyPage =
    Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage <= 1_000_000
      ? requestedPage
      : 1;
  const owner = await browserOwner();
  const { active, past, hasOlder } = owner
    ? await excavationWorkspace(owner, historyPage)
    : { active: [], past: [], hasOlder: false };

  return (
    <div className="excavation-workspace">
      {active.some(({ state }) => state === "running" || state === "queued") && (
        <ExcavationRefresh />
      )}
      <header className="excavation-workspace-header">
        <div>
          <h1 className="page-title">Your excavations</h1>
          <p className="muted">
            Pick up an active run or revisit the findings and graph from an earlier one.
          </p>
        </div>
        <Link href="/discover" className="studio-cta">
          Find a starting point <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </header>
      <div className="excavation-workspace-columns">
        <section
          aria-labelledby="active-excavations"
          className="excavation-column excavation-column-active"
        >
          <h2 id="active-excavations">
            <Layers3 size={19} aria-hidden="true" /> Active excavations
          </h2>
          {active.length ? (
            <ul className="excavation-cards">
              {active.map((run) => (
                <ExcavationCard key={run.id} run={run} />
              ))}
            </ul>
          ) : (
            <p className="excavation-empty">No active excavations.</p>
          )}
        </section>
        <section aria-labelledby="past-excavations" className="excavation-column">
          <h2 id="past-excavations">
            <Clock3 size={19} aria-hidden="true" /> Past excavations
          </h2>
          {past.length ? (
            <ul className="excavation-cards">
              {past.map((run) => (
                <ExcavationCard key={run.id} run={run} />
              ))}
            </ul>
          ) : (
            <p className="excavation-empty">
              {historyPage === 1
                ? "Completed, cancelled, and failed runs appear here."
                : "No excavations on this page."}
            </p>
          )}
          {(historyPage > 1 || hasOlder) && (
            <nav className="excavation-history-nav" aria-label="Excavation history pages">
              {historyPage > 1 && (
                <Link
                  className="inline-action"
                  href={historyPage === 2 ? "/investigate" : `/investigate?page=${historyPage - 1}`}
                >
                  Newer runs
                </Link>
              )}
              {hasOlder && (
                <Link className="inline-action" href={`/investigate?page=${historyPage + 1}`}>
                  Older runs
                </Link>
              )}
            </nav>
          )}
        </section>
      </div>
      <Link className="inline-action excavation-demo-link" href="/investigate?mode=demo">
        Try a demo run
      </Link>
    </div>
  );
}
