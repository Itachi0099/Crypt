"use client";

import { DEMO_ENGINES, DEMO_SEED_ID, demoEntities, type DemoEngine } from "@crypt/source-adapters";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { apiRequest, describeError } from "@/lib/client-api";
import type { InvestigationConfig } from "@/lib/investigation-config";
import { AudioHighlight, canRequestHighlight, type HighlightRecord } from "./AudioHighlight";
import { DemoBadge } from "./DemoBadge";
import type { InvestigationView } from "@/lib/investigations";

export function InvestigationPanel({
  seedId,
  runId,
  initialJob,
}: {
  seedId?: string;
  runId?: string;
  initialJob?: InvestigationView;
}) {
  const router = useRouter();
  const [target, setTarget] = useState(
    demoEntities.some(({ id }) => id === seedId) ? seedId! : DEMO_SEED_ID
  );
  const [engines, setEngines] = useState<DemoEngine[]>([...DEMO_ENGINES]);
  const [job, setJob] = useState(initialJob);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!runId) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let failures = 0;

    async function refresh() {
      try {
        const current = await apiRequest<InvestigationView>(
          `/api/investigations/${runId}`,
          "GET",
          undefined,
          controller.signal
        );
        if (controller.signal.aborted) return;
        failures = 0;
        setJob(current);
        setError("");
        if (["queued", "running", "paused", "awaiting_approval"].includes(current.state)) {
          timer = setTimeout(refresh, 2_000);
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        setError(describeError(error));
        if (++failures <= 3) timer = setTimeout(refresh, 2_000 * failures);
      }
    }

    void refresh();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [runId]);

  async function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const input: InvestigationConfig = {
      seedId: target,
      engines,
      mode: form.get("mode") === "semi_autonomous" ? "semi_autonomous" : "fully_autonomous",
      depth: Number(form.get("depth")),
      maxTasks: Number(form.get("maxTasks")),
      maxRequests: Number(form.get("maxRequests")),
      timeoutSeconds: Number(form.get("timeout")),
    };
    try {
      const { id } = await apiRequest<{ id: string }>("/api/investigations", "POST", input);
      router.push(`/investigate?run=${id}`);
    } catch (error) {
      setError(describeError(error));
      setBusy(false);
    }
  }

  async function act(action: "pause" | "resume" | "cancel") {
    setBusy(true);
    setError("");
    try {
      await apiRequest(`/api/investigations/${runId}`, "PATCH", { action });
    } catch (error) {
      setError(describeError(error));
    } finally {
      setBusy(false);
    }
  }

  const records = new Map<string, HighlightRecord>();
  for (const { relationship } of job?.findings ?? []) {
    const record = relationship?.toCatalogNode;
    if (record && !relationship.isRevoked && record.id !== job?.targetEntityId)
      records.set(record.id, record);
  }
  const music = [...records.values()]
    .sort(
      (left, right) =>
        Number(right.sourceName === "Internet Archive") -
          Number(left.sourceName === "Internet Archive") ||
        Number(canRequestHighlight(right)) - Number(canRequestHighlight(left))
    )
    .slice(0, 8);
  const pending = job?.tasks.filter(({ state }) => state === "pending").length ?? 0;
  const running = job?.tasks.filter(({ state }) => state === "running").length ?? 0;
  const skipped = job?.tasks.filter(({ state }) => state === "skipped").length ?? 0;
  const findings =
    job?.findings.filter(({ relationship }) => relationship && !relationship.isRevoked) ?? [];

  return (
    <div className="space-y-6">
      <header className="investigation-heading">
        <Link href="/investigate" className="inline-action excavation-back">
          All excavations
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="page-title">{runId ? "Investigation progress" : "New investigation"}</h1>
          {(!runId || job?.dataOrigin === "demo") && <DemoBadge origin="demo" />}
        </div>
      </header>
      {error && (
        <p role="alert" className="text-red-300">
          {error}
        </p>
      )}
      {runId ? (
        job ? (
          <>
            <section className="panel space-y-4" aria-label="Investigation progress">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="section-title">
                  <bdi>{job.title}</bdi>
                </h2>
                <span role="status" className="tag">
                  {job.state.replaceAll("_", " ")}
                </span>
              </div>
              <progress
                className="investigation-progress"
                aria-label="Tasks processed"
                value={job.tasks.length - pending - running}
                max={Math.max(1, job.tasks.length)}
              />
              <p className="muted">
                {job.completedTasks} completed
                {running > 0 && ` · ${running} running`}
                {pending > 0 && ` · ${pending} pending`}
                {job.failedTasks > 0 && ` · ${job.failedTasks} failed`}
                {skipped > 0 && ` · ${skipped} skipped`}
                {` · ${findings.length} ${findings.length === 1 ? "finding" : "findings"}`}
              </p>
              {job.state === "awaiting_approval" && (
                <p className="text-amber-300">
                  Approve the next depth to continue following connections.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {job.state === "running" && (
                  <button className="button" disabled={busy} onClick={() => act("pause")}>
                    Pause
                  </button>
                )}
                {["paused", "awaiting_approval"].includes(job.state) && (
                  <button className="button" disabled={busy} onClick={() => act("resume")}>
                    {job.state === "awaiting_approval" ? "Approve next depth" : "Resume"}
                  </button>
                )}
                {["running", "paused", "awaiting_approval"].includes(job.state) && (
                  <button className="button" disabled={busy} onClick={() => act("cancel")}>
                    Cancel
                  </button>
                )}
                <Link className="button button-primary" href={`/graph?run=${job.id}`}>
                  Open discovery graph
                </Link>
                <Link className="button" href="/discover">
                  New investigation
                </Link>
              </div>
            </section>
            {job.dataOrigin === "real" && (job.targetCatalog || music.length > 0) && (
              <section className="panel space-y-4" aria-label="Listen to this excavation">
                <h2 className="section-title">Listen to this excavation</h2>
                {job.targetCatalog && (
                  <AudioHighlight
                    key={job.targetCatalog.id}
                    runId={job.id}
                    record={job.targetCatalog}
                  />
                )}
                {music.length > 0 && (
                  <ul className="excavation-listen-list">
                    {music.map((record) => (
                      <li key={record.id}>
                        <bdi className="font-semibold">{record.name}</bdi>
                        <AudioHighlight runId={job.id} record={record} />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
            <section id="findings" className="panel space-y-4" aria-labelledby="findings-title">
              <h2 className="section-title" id="findings-title">
                Findings
              </h2>
              {findings.length ? (
                <ul className="excavation-detail-findings">
                  {findings.map(({ id, summaryText, relationshipId, relationship }) => (
                    <li key={id}>
                      <div className="space-y-1">
                        <p>
                          <bdi>{summaryText}</bdi>
                        </p>
                        <p className="muted text-xs">
                          {relationship?.assertionStatus} · {relationship?.confidence}% confidence
                        </p>
                      </div>
                      <Link
                        className="inline-action"
                        href={`/graph?run=${job.id}&edge=${relationshipId}`}
                      >
                        Inspect on graph
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">No findings yet.</p>
              )}
            </section>
            <details className="panel">
              <summary className="cursor-pointer font-medium">Task log</summary>
              <ul className="mt-3 divide-y divide-zinc-800 text-sm">
                {job.tasks.map((task) => (
                  <li key={task.id} className="flex flex-wrap justify-between gap-2 py-2">
                    <span>
                      {task.engineName} ·{" "}
                      <bdi>
                        {demoEntities.find(({ id }) => id === task.targetEntityId)?.name ??
                          task.targetEntityId}
                      </bdi>{" "}
                      · depth {task.depth}
                    </span>
                    <span className="muted">
                      {(task.outcome ?? task.state).replaceAll("_", " ")}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          </>
        ) : (
          !error && (
            <p role="status" className="muted">
              Loading investigation…
            </p>
          )
        )
      ) : (
        <form className="panel max-w-3xl space-y-6" onSubmit={start}>
          <label className="field">
            Starting point
            <select value={target} onChange={(event) => setTarget(event.target.value)}>
              {demoEntities.map(({ id, name, type }) => (
                <option key={id} value={id}>
                  {name} · {type}
                </option>
              ))}
            </select>
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="field">
              Connection depth{" "}
              <input name="depth" type="number" min={0} max={5} defaultValue={2} required />
            </label>
            <label className="field">
              Autonomy
              <select name="mode">
                <option value="fully_autonomous">Run automatically</option>
                <option value="semi_autonomous">Approve each deeper layer</option>
              </select>
            </label>
            <label className="field">
              Task limit{" "}
              <input name="maxTasks" type="number" min={1} max={200} defaultValue={100} required />
            </label>
            <label className="field">
              Request limit{" "}
              <input
                name="maxRequests"
                type="number"
                min={1}
                max={200}
                defaultValue={100}
                required
              />
            </label>
            <label className="field">
              Time limit in seconds{" "}
              <input name="timeout" type="number" min={1} max={120} defaultValue={60} required />
            </label>
          </div>
          <fieldset className="space-y-3">
            <legend className="field">Research engines</legend>
            <div className="flex flex-wrap gap-2">
              {DEMO_ENGINES.map((engine) => (
                <label key={engine} className="tag cursor-pointer">
                  <input
                    type="checkbox"
                    checked={engines.includes(engine)}
                    onChange={(event) =>
                      setEngines(
                        event.target.checked
                          ? [...engines, engine]
                          : engines.filter((value) => value !== engine)
                      )
                    }
                  />{" "}
                  {engine}
                </label>
              ))}
            </div>
          </fieldset>
          <button className="button button-primary" disabled={busy || !engines.length}>
            {busy ? "Starting…" : "Start excavation"}
          </button>
        </form>
      )}
    </div>
  );
}
