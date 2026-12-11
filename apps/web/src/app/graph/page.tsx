import "./workspace.css";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DiscoveryGraph } from "@/components/DiscoveryGraph";
import { browserOwner } from "@/lib/browser-owner";
import { investigationGraph } from "@/lib/investigation-graph";
import { getInvestigation, recentInvestigations } from "@/lib/investigations";

export default async function GraphPage({
  searchParams,
}: {
  searchParams: Promise<{ run?: string; edge?: string }>;
}) {
  const { run, edge } = await searchParams;
  const owner = await browserOwner();
  if (!run) {
    const recent = owner ? await recentInvestigations(owner) : [];
    return (
      <section className="space-y-4">
        <h1 className="page-title">Discovery graph</h1>
        {recent.length ? (
          recent.map(({ id, title, state, dataOrigin }) => (
            <Link key={id} className="result-row" href={`/graph?run=${id}`}>
              <bdi>{title}</bdi>
              <span className="tag">
                {dataOrigin === "real" ? "Live" : "Demo"} · {state.replaceAll("_", " ")}
              </span>
            </Link>
          ))
        ) : (
          <Link className="button button-primary" href="/discover">
            Start an investigation
          </Link>
        )}
      </section>
    );
  }

  const job = owner && (await getInvestigation(owner, run));
  if (!job) notFound();
  const graph = investigationGraph(job);
  return (
    <DiscoveryGraph
      key={`${job.id}:${edge ?? ""}`}
      title={job.title}
      origin={job.dataOrigin}
      jobId={job.id}
      state={job.state}
      focusedEdge={edge}
      findings={job.findings}
      {...graph}
    />
  );
}
