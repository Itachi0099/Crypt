"use client";

import type { AccessibleRelationshipRow, CytoscapeElement, CytoscapeNodeData } from "@crypt/graph";
import { demoEntities } from "@crypt/source-adapters";
import cytoscape from "cytoscape";
import {
  ArrowDownRight,
  ArrowUpRight,
  Bookmark,
  Crosshair,
  GitFork,
  List,
  Minus,
  Plus,
  Waypoints,
  X,
} from "lucide-react";
import gsap from "gsap";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { apiRequest, describeError } from "@/lib/client-api";
import type { InvestigationView } from "@/lib/investigations";
import { DemoBadge } from "./DemoBadge";
import { SoundCloudSourcePreview } from "./PlatformLookup";
import { ExcavationPlatformMatches } from "./ExcavationPlatformMatches";
import { ExcavateButton } from "./ExcavateButton";
import { evidenceHref } from "@/lib/evidence-link";
import type { CatalogRef } from "@/lib/real-catalog";
import { AudioHighlight } from "./AudioHighlight";
import { ScoreBreakdown } from "./ScoreBreakdown";

type Finding = InvestigationView["findings"][number];

const colors = {
  Track: "#e8a09a",
  Artist: "#efad76",
  Alias: "#b5a2d1",
  Release: "#e1c49b",
  Label: "#a3b6a9",
  PlatformProfile: "#a79d93",
};
type Selection = { type: "edge" | "node"; id: string };

const relationshipLabels: Record<string, string> = {
  DISCOGS_ARTIST_RELEASE: "Artist’s main release",
  DISCOGS_LABEL_RELEASE: "Release on this label",
  DISCOGS_RELEASE_LABEL: "Label on this release",
  DISCOGS_MAIN_EDITION: "Main edition",
  PLATFORM_LISTING: "Cross-platform listing",
  POSSIBLE_RELEASE_MATCH: "Possible release match",
};
const relationshipLabel = (type: string) =>
  relationshipLabels[type] ?? type.replaceAll("_", " ").toLowerCase();

const entityFor = (id: string) => demoEntities.find((entity) => entity.id === id);

export function DiscoveryGraph({
  title,
  origin,
  jobId,
  state,
  elements,
  rows,
  findings,
  focusedEdge,
}: {
  title: string;
  origin: "demo" | "real";
  jobId: string;
  state: string;
  elements: CytoscapeElement[];
  rows: AccessibleRelationshipRow[];
  findings: Finding[];
  focusedEdge?: string;
}) {
  const router = useRouter();
  const [view, setView] = useState<"graph" | "table">("graph");
  const [filter, setFilter] = useState("all");
  const [selection, setSelection] = useState<Selection | undefined>(() => {
    if (focusedEdge && rows.some(({ relationshipId }) => relationshipId === focusedEdge))
      return { type: "edge", id: focusedEdge };
    const lead = findings.reduce<Finding | undefined>(
      (best, entry) =>
        entry.similarityBasis === "discogs" &&
        entry.relationshipId &&
        (!best || entry.discoveryScore > best.discoveryScore)
          ? entry
          : best,
      undefined
    );
    return lead?.relationshipId ? { type: "edge", id: lead.relationshipId } : undefined;
  });
  const [sort, setSort] = useState<"discovery" | "confidence">("discovery");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const canvas = useRef<HTMLDivElement>(null);
  const graphRef = useRef<cytoscape.Core | null>(null);
  const inspector = useRef<HTMLElement>(null);
  const inspectTrigger = useRef<HTMLElement | null>(null);
  const graphView = useRef<
    | {
        positions: Map<string, cytoscape.Position>;
        zoom: number;
        pan: cytoscape.Position;
      }
    | undefined
  >(undefined);

  useLayoutEffect(() => {
    if (!inspector.current) return;
    const motion = gsap.matchMedia();
    motion.add(
      "(prefers-reduced-motion: no-preference)",
      () => {
        gsap.fromTo(
          "[data-evidence-reveal]",
          { y: 8, opacity: 0.45 },
          {
            y: 0,
            opacity: 1,
            duration: 0.27,
            stagger: 0.035,
            ease: "power2.out",
            clearProps: "transform,opacity",
          }
        );
      },
      inspector
    );
    return () => motion.revert();
  }, [selection?.id, selection?.type]);

  const inspect = useCallback((entry: Selection) => {
    setSelection(entry);
    setMessage("");
    setError("");
    const panel = inspector.current;
    if (panel && window.matchMedia("(max-width: 1023px)").matches) {
      inspectTrigger.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      panel.focus({ preventScroll: true });
      panel.scrollIntoView({
        block: "start",
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
    }
  }, []);

  function fitGraph() {
    const graph = graphRef.current;
    if (!graph?.nodes(":visible").length) return;
    const visible = graph.elements(":visible");
    graph.stop(true, false);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) graph.fit(visible, 34);
    else graph.animate({ fit: { eles: visible, padding: 34 } }, { duration: 280 });
  }

  function zoomGraph(factor: number) {
    const graph = graphRef.current;
    if (!graph) return;
    const at = { x: graph.width() / 2, y: graph.height() / 2 };
    const level = Math.min(graph.maxZoom(), Math.max(graph.minZoom(), graph.zoom() * factor));
    graph.stop(true, false);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      graph.zoom({ level, renderedPosition: at });
    else graph.animate({ zoom: { level, renderedPosition: at } }, { duration: 200 });
  }

  const shownRows = useMemo(() => {
    const filtered = rows.filter(
      ({ assertionStatus }) => filter === "all" || assertionStatus === filter
    );
    if (sort === "confidence") return filtered.sort((a, b) => b.confidence - a.confidence);
    const scores = new Map(
      findings.map(({ relationshipId, discoveryScore }) => [relationshipId, discoveryScore])
    );
    filtered.sort(
      (a, b) => (scores.get(b.relationshipId) ?? 0) - (scores.get(a.relationshipId) ?? 0)
    );
    return filtered;
  }, [rows, filter, sort, findings]);
  const mapElements = useMemo(
    () =>
      elements.map((element) => {
        if (element.group === "nodes" && "label" in element.data && element.data.metadata?.seed)
          return { ...element, data: { ...element.data, isSeed: true } };
        return element;
      }),
    [elements]
  );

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
    const previousView = graphView.current;
    const saved =
      previousView &&
      mapElements.every(
        ({ data, group }) => group !== "nodes" || previousView.positions.has(data.id)
      )
        ? previousView
        : undefined;
    const graph = cytoscape({
      container: canvas.current,
      elements: mapElements,
      minZoom: 0.25,
      maxZoom: 2.5,
      userZoomingEnabled: true,
      layout: saved
        ? {
            name: "preset",
            fit: false,
            positions: Object.fromEntries(saved.positions),
          }
        : {
            name: "breadthfirst",
            roots: mapElements.flatMap(({ data }) =>
              "isSeed" in data && data.isSeed ? [data.id] : []
            ),
            directed: false,
            circle: true,
            avoidOverlap: true,
            nodeDimensionsIncludeLabels: true,
            spacingFactor: 1.18,
            animate: false,
            padding: 28,
          },
      ...(saved && { zoom: saved.zoom, pan: saved.pan }),
      style: [
        {
          selector: "node",
          style: {
            label: "data(label)",
            color: "#f4e8d8",
            "font-family": "system-ui, sans-serif",
            "font-size": 13,
            "transition-property": "opacity",
            "transition-duration": 160,
            "text-wrap": "ellipsis",
            "text-max-width": "130px",
            "text-margin-y": 5,
            "text-background-color": "#161412",
            "text-background-opacity": 0.95,
            "text-background-padding": "3px",
            "text-valign": "bottom",
            width: 21,
            height: 21,
            "background-color": (node) =>
              colors[(node.data() as CytoscapeNodeData).type] ?? "#a79d93",
          },
        },
        { selector: 'node[type = "Track"]', style: { shape: "triangle" } },
        { selector: 'node[type = "Release"]', style: { shape: "round-rectangle" } },
        { selector: 'node[type = "Label"]', style: { shape: "diamond" } },
        { selector: 'node[type = "Alias"]', style: { shape: "hexagon" } },
        {
          selector: "edge",
          style: {
            width: 1.4,
            "transition-property": "opacity",
            "transition-duration": 160,
            "line-color": "#7d6a59",
            "target-arrow-color": "#7d6a59",
            "target-arrow-shape": "triangle",
            "curve-style": "bezier",
          },
        },
        { selector: ".map-muted", style: { opacity: 0.62 } },
        { selector: ".map-filtered", style: { display: "none" } },
        { selector: 'edge[assertionStatus != "verified"]', style: { "line-style": "dashed" } },
        {
          selector: "node[?isSeed]",
          style: {
            width: 31,
            height: 31,
            "border-color": "#ffcc9c",
            "border-width": 3,
            "font-weight": 700,
          },
        },
        { selector: "node:selected", style: { "border-color": "#fff", "border-width": 3 } },
        {
          selector: "edge:selected",
          style: { "line-color": "#efad76", "target-arrow-color": "#efad76", width: 4 },
        },
      ],
    });
    graphRef.current = graph;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const motionStyle = () =>
      graph.elements().style("transition-duration", reduceMotion.matches ? "0ms" : "160ms");
    motionStyle();
    reduceMotion.addEventListener("change", motionStyle);
    graph.on("tap", (event) => {
      if (event.target === graph) setSelection(undefined);
    });
    graph.on("tap", "edge", (event) => inspect({ type: "edge", id: event.target.id() }));
    graph.on("tap", "node", (event) => inspect({ type: "node", id: event.target.id() }));
    const observer = new ResizeObserver(() => graph.resize());
    observer.observe(canvas.current);
    return () => {
      graphView.current = {
        positions: new Map(graph.nodes().map((node) => [node.id(), node.position()])),
        zoom: graph.zoom(),
        pan: graph.pan(),
      };
      observer.disconnect();
      reduceMotion.removeEventListener("change", motionStyle);
      graphRef.current = null;
      graph.destroy();
    };
  }, [mapElements, view, inspect]);

  useEffect(() => {
    const graph = graphRef.current;
    if (!graph) return;
    graph.batch(() => {
      graph.$(":selected").unselect();
      graph.elements().removeClass("map-muted");
      if (!selection) return;
      const selected = graph.getElementById(selection.id);
      if (selected.empty()) return;
      selected.select();
      const neighborhood =
        selection.type === "node"
          ? selected.closedNeighborhood()
          : selected.union(selected.edges().connectedNodes().closedNeighborhood());
      graph.elements().difference(neighborhood).addClass("map-muted");
    });
  }, [selection, mapElements, view]);

  useEffect(() => {
    const graph = graphRef.current;
    if (!graph) return;
    graph.batch(() => {
      graph.elements(".map-filtered").removeClass("map-filtered");
      if (filter === "all") return;
      const matching = graph.edges().filter((edge) => edge.data("assertionStatus") === filter);
      graph.edges().difference(matching).addClass("map-filtered");
      graph
        .nodes()
        .difference(matching.connectedNodes().union(graph.nodes("[?isSeed]")))
        .addClass("map-filtered");
    });
  }, [filter, mapElements, view]);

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
    <div className="graph-workspace">
      <header className="graph-heading">
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="graph-kicker">
              <Waypoints size={15} aria-hidden="true" /> Discovery graph
            </span>
            <DemoBadge origin={origin} />
          </div>
          <h1 className="graph-title">
            <bdi>{title}</bdi>
          </h1>
          <p className="graph-metadata">
            {nodeRefs.size} {nodeRefs.size === 1 ? "entity" : "entities"}
            <span aria-hidden="true">/</span>
            {rows.length} {rows.length === 1 ? "relationship" : "relationships"}
            {state !== "completed" && (
              <span className="graph-run-state">{state.replaceAll("_", " ")}</span>
            )}
          </p>
        </div>
        <Link className="graph-button" href={`/investigate?run=${jobId}`}>
          Investigation progress <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      </header>
      {(message || error) && (
        <div className={error ? "graph-notice graph-notice-error" : "graph-notice"}>
          {error ? (
            <p role="alert">{error}</p>
          ) : (
            <p role="status">
              {message}{" "}
              <Link className="underline" href="/vault">
                Open vault
              </Link>
            </p>
          )}
          <button
            type="button"
            title="Dismiss notification"
            aria-label="Dismiss notification"
            onClick={() => {
              setMessage("");
              setError("");
            }}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}
      <div className="graph-layout">
        <div className="min-w-0 space-y-5">
          <section className="graph-surface min-w-0" aria-label="Relationship explorer">
            <div className="graph-toolbar">
              <div className="graph-switch" role="group" aria-label="Relationship view">
                <button
                  type="button"
                  className="graph-switch-button"
                  aria-pressed={view === "graph"}
                  onClick={() => setView("graph")}
                >
                  <GitFork size={15} aria-hidden="true" /> Graph
                </button>
                <button
                  type="button"
                  className="graph-switch-button"
                  aria-pressed={view === "table"}
                  aria-keyshortcuts="Alt+V"
                  onClick={() => setView("table")}
                >
                  <List size={15} aria-hidden="true" /> Table
                </button>
              </div>
              <div className="graph-toolbar-actions">
                <label className="graph-filter">
                  <span className="sr-only">Assertion status</span>
                  <select value={filter} onChange={(event) => setFilter(event.target.value)}>
                    <option value="all">All statuses</option>
                    <option value="verified">Verified</option>
                    <option value="probable">Probable</option>
                    <option value="similarity">Similarity</option>
                    <option value="hypothesis">Hypothesis</option>
                  </select>
                </label>
                <button
                  type="button"
                  className="graph-button"
                  disabled={saving || !shownRows.length}
                  onClick={saveGraph}
                >
                  <Bookmark size={15} aria-hidden="true" /> Save visible graph
                </button>
              </div>
            </div>
            {view === "graph" ? (
              <>
                <div className="graph-stage" key="map">
                  <div ref={canvas} className="graph-canvas graph-network" aria-hidden="true" />
                  <div className="graph-zoom" role="group" aria-label="Graph zoom">
                    <button
                      type="button"
                      aria-label="Zoom in"
                      title="Zoom in"
                      onClick={() => zoomGraph(1.22)}
                    >
                      <Plus size={17} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label="Zoom out"
                      title="Zoom out"
                      onClick={() => zoomGraph(1 / 1.22)}
                    >
                      <Minus size={17} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label="Fit graph"
                      title="Fit graph"
                      onClick={fitGraph}
                    >
                      <Crosshair size={17} aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <ul className="graph-legend">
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
              </>
            ) : (
              <div className="graph-table">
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
                      <tr
                        key={row.relationshipId}
                        data-selected={selection?.id === row.relationshipId}
                      >
                        <td>
                          <bdi>{row.fromName}</bdi>
                        </td>
                        <td>
                          <button
                            className="inline-action"
                            aria-pressed={selection?.id === row.relationshipId}
                            onClick={() => inspect({ type: "edge", id: row.relationshipId })}
                          >
                            {relationshipLabel(row.relationshipType)}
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
            {!shownRows.length && <p className="graph-empty">No relationships match this view.</p>}
          </section>
          <div className="graph-discoveries">
            {(discogsFinds.size > 0 || discogsLabels.size > 0) && (
              <section className="graph-surface graph-results" aria-labelledby="discogs-finds">
                <h3 id="discogs-finds" className="graph-results-title">
                  Discogs finds
                </h3>
                {discogsLabels.size > 0 && (
                  <ul className="graph-labels" aria-label="Labels found on Discogs">
                    {[...discogsLabels].map(([id, entry]) => (
                      <li key={id} className="graph-label">
                        <button
                          type="button"
                          className="graph-text-button"
                          aria-pressed={selection?.id === entry.relationshipId}
                          onClick={() =>
                            entry.relationshipId &&
                            inspect({ type: "edge", id: entry.relationshipId })
                          }
                        >
                          <bdi>{nodeRefs.get(id)?.label}</bdi>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {discogsFinds.size > 0 && (
                  <p className="graph-results-hint">Ranked by label size and format.</p>
                )}
                <ol className="graph-findings">
                  {[...discogsFinds.values()]
                    .sort((a, b) => b.discoveryScore - a.discoveryScore)
                    .map((entry) => (
                      <li
                        key={entry.id}
                        className="graph-finding"
                        data-selected={selection?.id === entry.relationshipId}
                      >
                        <button
                          type="button"
                          className="graph-finding-button"
                          aria-pressed={selection?.id === entry.relationshipId}
                          onClick={() =>
                            entry.relationshipId &&
                            inspect({ type: "edge", id: entry.relationshipId })
                          }
                        >
                          <span className="min-w-0">
                            <bdi>{nodeRefs.get(entry.discoveredEntityId)?.label}</bdi>
                            {entry.relationship?.fromCatalogNode && (
                              <span>{entry.relationship.fromCatalogNode.name}</span>
                            )}
                          </span>
                          <span
                            className="graph-finding-score"
                            aria-label={`Discovery score ${entry.discoveryScore.toFixed(0)} out of 100`}
                          >
                            {entry.discoveryScore.toFixed(0)}
                            <small>/100</small>
                          </span>
                        </button>
                        {entry.relationship?.fromCatalogNode && (
                          <a
                            className="graph-attribution"
                            href={entry.relationship.fromCatalogNode.sourceUrl}
                            target="_blank"
                            rel="noopener"
                          >
                            Data provided by Discogs.
                          </a>
                        )}
                      </li>
                    ))}
                </ol>
              </section>
            )}
            {suggested.size > 0 && (
              <section className="graph-surface graph-results" aria-labelledby="suggested-releases">
                <h3 id="suggested-releases" className="graph-results-title">
                  Suggested releases
                </h3>
                <ol className="space-y-2 text-sm">
                  {[...suggested].slice(0, 8).map(([id, entry]) => (
                    <li key={id} className="flex justify-between gap-2">
                      <button
                        type="button"
                        aria-pressed={selection?.id === entry.relationshipId}
                        className="inline-action text-left"
                        onClick={() =>
                          entry.relationshipId &&
                          inspect({ type: "edge", id: entry.relationshipId })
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
            {platformFindings.length > 0 && (
              <section className="graph-surface graph-results" aria-labelledby="platform-evidence">
                <h3 id="platform-evidence" className="graph-results-title">
                  Cross-platform links
                </h3>
                <ul className="space-y-2 text-sm">
                  {platformFindings.map((entry) => (
                    <li key={entry.id} className="flex justify-between gap-2">
                      <button
                        type="button"
                        aria-pressed={selection?.id === entry.relationshipId}
                        className="inline-action text-left"
                        onClick={() =>
                          entry.relationshipId &&
                          inspect({ type: "edge", id: entry.relationshipId })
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
            {origin === "real" && (
              <details className="graph-surface graph-provider-panel">
                <summary>Direct platform search</summary>
                <ExcavationPlatformMatches key={jobId} jobId={jobId} compact />
              </details>
            )}
          </div>
        </div>
        <aside
          className="graph-surface graph-inspector"
          aria-label="Provenance inspector"
          ref={inspector}
          tabIndex={-1}
        >
          <div className="graph-inspector-heading">
            <span className="graph-kicker">
              <Crosshair size={15} aria-hidden="true" /> Evidence
            </span>
            {selection && (
              <button
                type="button"
                className="graph-return"
                onClick={() => {
                  const target = inspectTrigger.current;
                  if (target && target !== document.body && target.isConnected) target.focus();
                  else canvas.current?.parentElement?.scrollIntoView({ block: "start" });
                }}
              >
                Back to map
              </button>
            )}
          </div>
          <div className="graph-inspector-body">
            {relationship && finding ? (
              <>
                <div className="graph-inspector-selection" data-evidence-reveal>
                  <h2>
                    <bdi>{nodeRefs.get(finding.discoveredEntityId)?.label ?? "Relationship"}</bdi>
                  </h2>
                  <p>{relationshipLabel(relationship.relationshipType)}</p>
                  <div className="flex flex-wrap gap-2">
                    <span className="graph-status">{relationship.assertionStatus}</span>
                    <span className="graph-status">Depth {finding.depth}</span>
                  </div>
                </div>
                <div className="graph-save">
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
                    className="graph-button graph-button-primary"
                    disabled={saving}
                    onClick={() => save(finding.id, collection || undefined)}
                  >
                    <Bookmark size={16} aria-hidden="true" /> {saving ? "Saving…" : "Save finding"}
                  </button>
                </div>
                {relationship.toCatalogNode && (
                  <AudioHighlight
                    key={relationship.toCatalogNode.id}
                    runId={jobId}
                    record={relationship.toCatalogNode}
                  />
                )}
                {relationship.relationshipEvidence.map(({ evidence }) => (
                  <article key={evidence.id} className="graph-proof" data-evidence-reveal>
                    <p className="graph-proof-type">{evidence.evidenceType} evidence</p>
                    <p>{evidence.rawSnippet}</p>
                    <Link className="inline-action" href={evidenceHref(evidence)}>
                      {evidence.source.name}{" "}
                      <ArrowUpRight size={13} aria-hidden="true" className="inline" />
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
                  <AudioHighlight
                    key={selectedCatalogNode.id}
                    runId={jobId}
                    record={{
                      id: selectedCatalogNode.id,
                      kind: selectedCatalogNode.type,
                      name: selectedCatalogNode.label,
                      sourceName: selectedCatalogNode.subLabel ?? "original source",
                      sourceUrl: selectedCatalogNode.metadata.url,
                    }}
                  />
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
              <div className="graph-inspector-empty" data-evidence-reveal>
                <ArrowDownRight size={23} aria-hidden="true" />
                <h2>Inspect a connection</h2>
                <p>
                  Select a relationship on the graph or a find below to see its sources and save it.
                </p>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
