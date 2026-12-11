"use client";

import type { AccessibleRelationshipRow, CytoscapeElement, CytoscapeNodeData } from "@crypt/graph";
import { demoEntities } from "@crypt/source-adapters";
import cytoscape from "cytoscape";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { apiRequest, describeError } from "@/lib/client-api";
import type { InvestigationView } from "@/lib/investigations";
import { DemoBadge } from "./DemoBadge";
import { SoundCloudSourcePreview } from "./PlatformLookup";
import { ExcavationPlatformMatches } from "./ExcavationPlatformMatches";
import { ExcavateButton } from "./ExcavateButton";
import { evidenceHref } from "@/lib/evidence-link";
import type { CatalogRef } from "@/lib/real-catalog";
import { ScoreBreakdown } from "./ScoreBreakdown";

type Finding = InvestigationView["findings"][number];

const colors = {
  Track: "#ff9f9c",
  Artist: "#62dab0",
  Alias: "#d7abfb",
  Release: "#f2c775",
  Label: "#85baff",
  PlatformProfile: "#a1a1aa",
};
const entityFor = (id: string) => demoEntities.find((entity) => entity.id === id);

export function DiscoveryGraph({
  title,
  origin,
  jobId,
  state,
  elements,
  rows,
  findings,
}: {
  title: string;
  origin: "demo" | "real";
  jobId: string;
  state: string;
  elements: CytoscapeElement[];
  rows: AccessibleRelationshipRow[];
  findings: Finding[];
}) {
  const router = useRouter();
  const [view, setView] = useState<"graph" | "table">("graph");
  const [filter, setFilter] = useState("all");
  const [selection, setSelection] = useState<{ type: "edge" | "node"; id: string }>();
  const [sort, setSort] = useState<"discovery" | "confidence">("discovery");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const canvas = useRef<HTMLDivElement>(null);

  const shownRows = useMemo(() => {
    const filtered = rows.filter(
      ({ assertionStatus }) => filter === "all" || assertionStatus === filter
    );
    if (sort === "confidence") filtered.sort((a, b) => b.confidence - a.confidence);
    return filtered;
  }, [rows, filter, sort]);
  const shownElements = useMemo(() => {
    const ids = new Set(shownRows.map(({ relationshipId }) => relationshipId));
    return elements.filter(({ data, group }) => group === "nodes" || ids.has(data.id));
  }, [elements, shownRows]);

  useEffect(() => {
    function toggle(event: KeyboardEvent) {
      if (event.altKey && event.code === "KeyV") {
        event.preventDefault();
        setView((previous) => (previous === "graph" ? "table" : "graph"));
      }
    }
    window.addEventListener("keydown", toggle);
    return () => window.removeEventListener("keydown", toggle);
  }, []);

  useEffect(() => {
    if (!canvas.current || view !== "graph") return;
    const graph = cytoscape({
      container: canvas.current,
      elements: shownElements,
      minZoom: 0.25,
      maxZoom: 2.5,
      wheelSensitivity: 0.2,
      layout: {
        name: "cose",
        animate: false,
        randomize: true,
        nodeRepulsion: () => 14000,
        padding: 30,
      },
      style: [
        {
          selector: "node",
          style: {
            label: "data(label)",
            color: "#f4f4f5",
            "font-size": 12,
            "text-margin-y": 5,
            "text-background-color": "#111519",
            "text-background-opacity": 0.95,
            "text-background-padding": "3px",
            "text-valign": "bottom",
            width: 28,
            height: 28,
            "background-color": (node) =>
              colors[(node.data() as CytoscapeNodeData).type] ?? "#a1a1aa",
          },
        },
        { selector: 'node[type = "Track"]', style: { shape: "triangle" } },
        { selector: 'node[type = "Release"]', style: { shape: "round-rectangle" } },
        { selector: 'node[type = "Label"]', style: { shape: "diamond" } },
        { selector: 'node[type = "Alias"]', style: { shape: "hexagon" } },
        {
          selector: "edge",
          style: {
            width: 2,
            "line-color": "#64748b",
            "target-arrow-color": "#64748b",
            "target-arrow-shape": "triangle",
            "curve-style": "bezier",
          },
        },
        { selector: 'edge[assertionStatus != "verified"]', style: { "line-style": "dashed" } },
        { selector: "node:selected", style: { "border-color": "#fff", "border-width": 3 } },
        {
          selector: "edge:selected",
          style: { "line-color": "#62dab0", "target-arrow-color": "#62dab0", width: 4 },
        },
      ],
    });
    graph.on("tap", "edge", (event) => setSelection({ type: "edge", id: event.target.id() }));
    graph.on("tap", "node", (event) => setSelection({ type: "node", id: event.target.id() }));
    const observer = new ResizeObserver(() => graph.resize());
    observer.observe(canvas.current);
    return () => {
      observer.disconnect();
      graph.destroy();
    };
  }, [shownElements, view]);

  const finding =
    selection?.type === "edge"
      ? findings.find(({ relationshipId }) => relationshipId === selection.id)
      : undefined;
  const selectedEntity =
    selection?.type === "node" && origin === "demo" ? entityFor(selection.id) : undefined;
  const selectedCatalogNode =
    selection?.type === "node" && origin === "real"
      ? (elements.find(({ group, data }) => group === "nodes" && data.id === selection.id)?.data as
          CytoscapeNodeData | undefined)
      : undefined;
  const nodeRefs = new Map(
    elements.flatMap(({ group, data }) =>
      group === "nodes" && "label" in data ? [[data.id, data] as const] : []
    )
  );
  const platformFindings = findings.filter(({ similarityBasis }) => similarityBasis === "platform");
  const discogsFinds = new Map<string, Finding>();
  const discogsLabels = new Map<string, Finding>();
  for (const entry of findings) {
    if (entry.similarityBasis === "discogs") {
      const previous = discogsFinds.get(entry.discoveredEntityId);
      if (!previous || entry.discoveryScore > previous.discoveryScore)
        discogsFinds.set(entry.discoveredEntityId, entry);
    }
    if (entry.relationship?.relationshipType === "DISCOGS_RELEASE_LABEL")
      discogsLabels.set(entry.discoveredEntityId, entry);
  }
  const suggested = new Map<string, Finding>();
  const recommendationOrder = findings
    .filter(
      (entry) =>
        entry.similarityBasis && !["catalog", "platform", "discogs"].includes(entry.similarityBasis)
    )
    .sort(
      (a, b) =>
        Number(b.similarityBasis === "audio") - Number(a.similarityBasis === "audio") ||
        b.discoveryScore - a.discoveryScore
    );
  for (const entry of recommendationOrder) {
    if (
      nodeRefs.get(entry.discoveredEntityId)?.type === "Release" &&
      !suggested.has(entry.discoveredEntityId)
    ) {
      suggested.set(entry.discoveredEntityId, entry);
    }
  }

  async function save(findingId: string, collectionId?: string) {
    setMessage("");
    setError("");
    setSaving(true);
    try {
      await apiRequest("/api/vault", "POST", { action: "save", findingId, collectionId });
      setMessage("Saved to the vault.");
    } catch (error) {
      setError(describeError(error));
    } finally {
      setSaving(false);
    }
  }

  async function saveGraph() {
    setSaving(true);
    setMessage("");
    setError("");
    try {
      await apiRequest("/api/vault", "POST", {
        action: "save-graph",
        investigationId: jobId,
        collectionId: collection || undefined,
        relationshipIds: shownRows.map(({ relationshipId }) => relationshipId),
      });
      setMessage("Graph snapshot saved to the vault.");
    } catch (error) {
      setError(describeError(error));
    } finally {
      setSaving(false);
    }
  }

  const [collections, setCollections] = useState<
    { id: string; title: string; dataOrigin: "demo" | "real" }[]
  >([]);
  const [collection, setCollection] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    apiRequest<{ id: string; title: string; dataOrigin: "demo" | "real" }[]>(
      "/api/vault",
      "GET",
      undefined,
      controller.signal
    )
      .then(setCollections)
      .catch(() => {});
    return () => controller.abort();
  }, []);
  const relationship = finding?.relationship;
  const latestReview = relationship?.reviews.find(({ reviewerType }) => reviewerType === "user");
  const [reviewing, setReviewing] = useState(false);

  async function review(action: "confirmed" | "rejected" | "revoked") {
    if (!finding) return;
    setReviewing(true);
    setMessage("");
    setError("");
    try {
      await apiRequest(`/api/investigations/${jobId}/reviews`, "POST", {
        findingId: finding.id,
        action,
      });
      router.refresh();
    } catch (error) {
      setError(describeError(error));
    } finally {
      setReviewing(false);
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="page-title">Discovery graph</h1>
            <DemoBadge origin={origin} />
          </div>
          <p className="muted">
            Starting point <bdi className="text-zinc-100">{title}</bdi>
          </p>
        </div>
        <Link className="button" href={`/investigate?run=${jobId}`}>
          Investigation progress
        </Link>
      </header>
      {state !== "completed" && (
        <p className="muted">
          Showing findings recorded so far.{" "}
          <Link className="text-emerald-300 underline" href={`/investigate?run=${jobId}`}>
            Check the investigation
          </Link>{" "}
          for the latest progress.
        </p>
      )}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="panel min-w-0 space-y-4" aria-label="Relationship explorer">
          <div className="flex flex-wrap items-end gap-2">
            <button
              className="button"
              aria-pressed={view === "graph"}
              onClick={() => setView("graph")}
            >
              Graph
            </button>
            <button
              className="button"
              aria-pressed={view === "table"}
              aria-keyshortcuts="Alt+V"
              onClick={() => setView("table")}
            >
              Table
            </button>
            <button className="button" disabled={saving || !shownRows.length} onClick={saveGraph}>
              Save visible graph
            </button>
            <label className="field ml-auto min-w-36">
              Assertion status
              <select value={filter} onChange={(event) => setFilter(event.target.value)}>
                {["all", "verified", "probable", "similarity", "hypothesis"].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
          </div>
          {view === "graph" ? (
            <>
              <ul className="flex flex-wrap gap-3 text-xs text-zinc-300">
                {Object.entries(colors)
                  .filter(([label]) => label !== "PlatformProfile")
                  .map(([label, value]) => (
                    <li key={label} className="flex items-center gap-1.5">
                      <span
                        className="inline-block size-2 rounded-full"
                        style={{ backgroundColor: value }}
                      />
                      {label}
                    </li>
                  ))}
              </ul>
              <div ref={canvas} className="graph-canvas" aria-hidden="true" />
            </>
          ) : (
            <div className="overflow-x-auto">
              <label className="field mb-3 max-w-52">
                Sort relationships
                <select
                  value={sort}
                  onChange={(event) =>
                    setSort(event.target.value === "confidence" ? "confidence" : "discovery")
                  }
                >
                  <option value="discovery">Discovery score</option>
                  <option value="confidence">Evidence confidence</option>
                </select>
              </label>
              <table className="detail-table">
                <thead>
                  <tr>
                    <th scope="col">From</th>
                    <th scope="col">Relationship</th>
                    <th scope="col">To</th>
                    <th scope="col">Status</th>
                    <th scope="col">Confidence</th>
                  </tr>
                </thead>
                <tbody>
                  {shownRows.map((row) => (
                    <tr key={row.relationshipId}>
                      <td>
                        <bdi>{row.fromName}</bdi>
                      </td>
                      <td>
                        <button
                          className="inline-action"
                          onClick={() => setSelection({ type: "edge", id: row.relationshipId })}
                        >
                          {row.relationshipType.replaceAll("_", " ").toLowerCase()}
                        </button>
                      </td>
                      <td>
                        <bdi>{row.toName}</bdi>
                      </td>
                      <td>{row.assertionStatus}</td>
                      <td>{row.confidence}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {!shownRows.length && <p className="muted">No relationships match this view.</p>}
        </section>
        <aside className="panel space-y-4" aria-label="Provenance inspector">
          <h2 className="section-title">Provenance inspector</h2>
          {relationship && finding ? (
            <>
              <div className="flex flex-wrap gap-2">
                <span className="tag">{relationship.assertionStatus}</span>
                <span className="tag">Discovery depth {finding.depth}</span>
              </div>
              {relationship.relationshipEvidence.map(({ evidence }) => (
                <article key={evidence.id} className="evidence space-y-2">
                  <p className="section-label">{evidence.evidenceType} evidence</p>
                  <p>{evidence.rawSnippet}</p>
                  <Link className="inline-action" href={evidenceHref(evidence)}>
                    {evidence.source.name}
                  </Link>
                </article>
              ))}
              {relationship.toCatalogNode?.sourceName === "SoundCloud" && (
                <SoundCloudSourcePreview
                  key={relationship.toCatalogNode.sourceUrl}
                  url={relationship.toCatalogNode.sourceUrl}
                />
              )}
              <ScoreBreakdown score={finding} />
              {relationship.relationshipType === "ALIAS_OF" && (
                <div className="space-y-2">
                  <p className="text-sm font-medium">
                    Your alias review{" "}
                    <span className="muted">
                      {latestReview && latestReview.action !== "revoked"
                        ? latestReview.action
                        : "pending"}
                    </span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      className="button"
                      disabled={reviewing || latestReview?.action === "confirmed"}
                      onClick={() => review("confirmed")}
                    >
                      Confirm
                    </button>
                    <button
                      className="button"
                      disabled={reviewing || latestReview?.action === "rejected"}
                      onClick={() => review("rejected")}
                    >
                      Reject
                    </button>
                    {latestReview && latestReview.action !== "revoked" && (
                      <button
                        className="button"
                        disabled={reviewing}
                        onClick={() => review("revoked")}
                      >
                        Undo review
                      </button>
                    )}
                  </div>
                </div>
              )}
              {relationship.reviews.length > 0 && (
                <details className="text-sm">
                  <summary className="cursor-pointer">Review history</summary>
                  <ul className="mt-2 space-y-2">
                    {relationship.reviews.map((review) => (
                      <li key={review.id} className="muted">
                        {review.reviewerType} · {review.action} · {review.confidence}%
                        {review.note && ` · ${review.note}`}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              <div className="space-y-2">
                <label className="field">
                  Save to collection
                  <select
                    value={collection}
                    onChange={(event) => setCollection(event.target.value)}
                  >
                    <option value="">Default saved discoveries</option>
                    {collections
                      .filter(({ dataOrigin }) => dataOrigin === origin)
                      .map(({ id, title }) => (
                        <option key={id} value={id}>
                          {title}
                        </option>
                      ))}
                  </select>
                </label>
                <button
                  className="button button-primary"
                  disabled={saving}
                  onClick={() => save(finding.id, collection || undefined)}
                >
                  {saving ? "Saving…" : "Save finding"}
                </button>
              </div>
            </>
          ) : selectedCatalogNode ? (
            <>
              <p className="text-lg font-semibold">
                <bdi>{selectedCatalogNode.label}</bdi>
              </p>
              <p className="muted">
                {selectedCatalogNode.type}
                {selectedCatalogNode.subLabel && ` · ${selectedCatalogNode.subLabel}`}
              </p>
              {typeof selectedCatalogNode.metadata?.url === "string" && (
                <a
                  className="inline-action"
                  href={selectedCatalogNode.metadata.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open source record
                </a>
              )}
              {Boolean(selectedCatalogNode.metadata?.ref) &&
                ((selectedCatalogNode.metadata?.ref as CatalogRef).provider === "platform" ? (
                  <>
                    <Link
                      className="button"
                      href={`/discover?${new URLSearchParams({ platform: String(selectedCatalogNode.metadata?.url) })}`}
                    >
                      Trace this platform link
                    </Link>
                    {selectedCatalogNode.subLabel === "Discogs" && (
                      <ExcavateButton catalog={selectedCatalogNode.metadata?.ref as CatalogRef}>
                        Excavate on Discogs
                      </ExcavateButton>
                    )}
                    {selectedCatalogNode.subLabel === "SoundCloud" && (
                      <SoundCloudSourcePreview
                        key={String(selectedCatalogNode.metadata?.url)}
                        url={String(selectedCatalogNode.metadata?.url)}
                      />
                    )}
                  </>
                ) : (
                  <ExcavateButton catalog={selectedCatalogNode.metadata?.ref as CatalogRef}>
                    Excavate from here
                  </ExcavateButton>
                ))}
            </>
          ) : selectedEntity ? (
            <>
              <p className="text-lg font-semibold">
                <bdi>{selectedEntity.name}</bdi>
              </p>
              <p className="muted">{selectedEntity.description}</p>
              <Link
                className="button button-primary"
                href={`/investigate?seed=${selectedEntity.id}`}
              >
                Investigate from here
              </Link>
            </>
          ) : (
            <p className="muted">
              Select a relationship to see its sources, confidence, and discovery score.
            </p>
          )}
          {platformFindings.length > 0 && (
            <section
              className="space-y-2 border-t border-zinc-800 pt-3"
              aria-labelledby="platform-evidence"
            >
              <h3 id="platform-evidence" className="font-semibold">
                Cross-platform links
              </h3>
              <ul className="space-y-2 text-sm">
                {platformFindings.map((entry) => (
                  <li key={entry.id} className="flex justify-between gap-2">
                    <button
                      type="button"
                      className="inline-action text-left"
                      onClick={() =>
                        entry.relationshipId &&
                        setSelection({ type: "edge", id: entry.relationshipId })
                      }
                    >
                      <bdi>{nodeRefs.get(entry.discoveredEntityId)?.label}</bdi>
                    </button>
                    <span className="tag">
                      {entry.relationship?.assertionStatus === "probable"
                        ? "Possible match"
                        : "Catalog link"}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {origin === "real" && <ExcavationPlatformMatches key={jobId} jobId={jobId} />}
          {(discogsFinds.size > 0 || discogsLabels.size > 0) && (
            <section
              className="space-y-2 border-t border-zinc-800 pt-3"
              aria-labelledby="discogs-finds"
            >
              <h3 id="discogs-finds" className="font-semibold">
                Discogs finds
              </h3>
              {discogsLabels.size > 0 && (
                <ul className="space-y-1 text-sm" aria-label="Labels found on Discogs">
                  {[...discogsLabels].map(([id, entry]) => (
                    <li key={id} className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        className="inline-action"
                        onClick={() =>
                          entry.relationshipId &&
                          setSelection({ type: "edge", id: entry.relationshipId })
                        }
                      >
                        <bdi>{nodeRefs.get(id)?.label}</bdi>
                      </button>
                      <span className="tag">Label</span>
                    </li>
                  ))}
                </ul>
              )}
              {discogsFinds.size > 0 && (
                <p className="muted text-sm">
                  Smaller catalogs, EPs, and singles rank higher. Select a release to inspect its
                  evidence and save it.
                </p>
              )}
              <ol className="space-y-2 text-sm">
                {[...discogsFinds.values()]
                  .sort((a, b) => b.discoveryScore - a.discoveryScore)
                  .map((entry) => (
                    <li key={entry.id} className="space-y-1">
                      <button
                        type="button"
                        className="inline-action text-left"
                        onClick={() =>
                          entry.relationshipId &&
                          setSelection({ type: "edge", id: entry.relationshipId })
                        }
                      >
                        <bdi>{nodeRefs.get(entry.discoveredEntityId)?.label}</bdi>
                      </button>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="tag">{entry.discoveryScore.toFixed(0)}/100</span>
                        {entry.relationship?.fromCatalogNode && (
                          <a
                            className="inline-action"
                            href={entry.relationship.fromCatalogNode.sourceUrl}
                            target="_blank"
                            rel="noopener"
                          >
                            Data provided by Discogs.
                          </a>
                        )}
                      </div>
                    </li>
                  ))}
              </ol>
            </section>
          )}
          {suggested.size > 0 && (
            <section
              className="space-y-2 border-t border-zinc-800 pt-3"
              aria-labelledby="suggested-releases"
            >
              <h3 id="suggested-releases" className="font-semibold">
                Suggested releases
              </h3>
              <ol className="space-y-2 text-sm">
                {[...suggested].slice(0, 8).map(([id, entry]) => (
                  <li key={id} className="flex justify-between gap-2">
                    <button
                      type="button"
                      className="inline-action text-left"
                      onClick={() =>
                        entry.relationshipId &&
                        setSelection({ type: "edge", id: entry.relationshipId })
                      }
                    >
                      <bdi>{nodeRefs.get(id)?.label}</bdi>
                    </button>
                    <span className="tag">
                      {entry.similarityBasis === "audio"
                        ? "Audio"
                        : entry.similarityBasis === "label"
                          ? "Label"
                          : entry.similarityBasis === "credits"
                            ? "Credits"
                            : "Tags"}{" "}
                      {entry.discoveryScore.toFixed(0)}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          )}
          {message && (
            <p role="status" className="text-emerald-300">
              {message}{" "}
              <Link className="underline" href="/vault">
                Open vault
              </Link>
            </p>
          )}
          {error && (
            <p role="alert" className="text-red-300">
              {error}
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
