"use client";

import { compareAudio, type AudioFeatures } from "@crypt/ranking";
import { MAX_AUDIO_BYTES, MAX_AUDIO_SECONDS, type ArchiveTrack } from "@crypt/source-adapters";
import { useEffect, useRef, useState } from "react";
import { analyzeInBrowser, audioInputName, type AudioInput } from "@/lib/browser-audio";
import { describeError } from "@/lib/client-api";
import { compareCandidates, comparisonStatus } from "@/lib/compare-candidates";

export const trackKey = (track: ArchiveTrack) => JSON.stringify([track.archiveId, track.file]);
export const maxCandidates = 6;
interface AudioMatch {
  track: ArchiveTrack;
  score: number;
  features: AudioFeatures;
}

function ExternalCredit({ track }: { track: ArchiveTrack }) {
  return (
    <p className="muted text-xs">
      {track.creator && <>{track.creator} · </>}
      <a className="inline-action" href={track.sourceUrl} target="_blank" rel="noreferrer">
        {track.release}
      </a>
      {" · "}
      <a className="inline-action" href={track.licenseUrl} target="_blank" rel="noreferrer">
        License
      </a>
    </p>
  );
}

export function AudioLab({
  reference,
  candidates,
  onReference,
  onRemove,
  busy,
  onBusy,
}: {
  reference?: AudioInput;
  candidates: ArchiveTrack[];
  onReference: (value?: AudioInput) => void;
  onRemove: (track: ArchiveTrack) => void;
  busy: boolean;
  onBusy: (value: boolean) => void;
}) {
  const [summary, setSummary] = useState<AudioFeatures>();
  const [matches, setMatches] = useState<AudioMatch[]>([]);
  const [issues, setIssues] = useState<string[]>([]);
  const [status, setStatus] = useState("");
  const active = useRef<AbortController | null>(null);
  const cache = useRef(new Map<string, AudioFeatures>());

  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => {
    if (active.current) return;
    setSummary(undefined);
    setMatches([]);
    setIssues([]);
    setStatus("");
  }, [reference, candidates]);

  function chooseFile(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_AUDIO_BYTES || !file.size) {
      setIssues(["Choose a nonempty MP3, WAV, or other supported audio file up to 16 MB."]);
      return;
    }
    onReference({ type: "local", file });
  }

  async function trackFeatures(track: ArchiveTrack, signal: AbortSignal) {
    const key = trackKey(track);
    const saved = cache.current.get(key);
    if (saved) return saved;
    const features = await analyzeInBrowser({ type: "archive", track }, signal);
    if (cache.current.size >= 30) cache.current.clear();
    cache.current.set(key, features);
    return features;
  }

  async function run() {
    if (!reference || active.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    active.current = controller;
    onBusy(true);
    setSummary(undefined);
    setMatches([]);
    setIssues([]);
    setStatus("Analyzing the reference recording…");
    try {
      const base =
        reference.type === "archive"
          ? await trackFeatures(reference.track, signal)
          : await analyzeInBrowser(reference, signal);
      signal.throwIfAborted();
      setSummary(base);
      const eligible = candidates.filter(
        (track) => reference.type === "local" || trackKey(reference.track) !== trackKey(track)
      );
      let completed = 0;
      let succeeded = 0;
      if (eligible.length)
        setStatus(`Reference analyzed. Comparing 0 of ${eligible.length} candidates…`);
      await compareCandidates(
        eligible,
        signal,
        (track) => trackFeatures(track, signal),
        (track, result) => {
          completed++;
          if (result.status === "fulfilled") {
            succeeded++;
            const features = result.value;
            const { score } = compareAudio(base, features);
            setMatches((previous) =>
              [...previous, { track, score, features }].sort(
                (a, b) => b.score - a.score || trackKey(a.track).localeCompare(trackKey(b.track))
              )
            );
          } else {
            setIssues((previous) => [
              ...previous,
              `${track.title}: ${describeError(result.reason)}`,
            ]);
          }
          setStatus(`Reference analyzed. Comparing ${completed} of ${eligible.length} candidates…`);
        }
      );
      setStatus(
        signal.aborted ? "Analysis stopped." : comparisonStatus(succeeded, eligible.length)
      );
    } catch (error) {
      if (!signal.aborted) setIssues([describeError(error)]);
      setStatus(signal.aborted ? "Analysis stopped." : "");
    } finally {
      active.current = null;
      onBusy(false);
    }
  }

  return (
    <aside className="panel space-y-4" aria-labelledby="audio-lab-title" id="audio-lab">
      <h2 className="section-title" id="audio-lab-title">
        Audio analysis
      </h2>
      <p className="muted text-sm">
        Compare the first {MAX_AUDIO_SECONDS} seconds by rhythm, brightness, frequency balance, and
        pitch profile. Local files stay in this browser.
      </p>
      <label className="field">
        Use a local reference recording
        <input
          type="file"
          accept="audio/*,.flac,.wav,.ogg,.opus,.m4a,.mp3"
          disabled={busy}
          onChange={(event) => {
            chooseFile(event.currentTarget.files?.[0]);
            event.currentTarget.value = "";
          }}
        />
      </label>
      {reference && (
        <div className="evidence space-y-1">
          <p className="section-label">Reference recording</p>
          <p className="break-words font-semibold">{audioInputName(reference)}</p>
          {reference.type === "archive" && <ExternalCredit track={reference.track} />}
          <button
            type="button"
            className="inline-action"
            disabled={busy}
            onClick={() => onReference()}
          >
            Clear reference
          </button>
        </div>
      )}
      {candidates.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-semibold">
            Candidates ({candidates.length}/{maxCandidates})
          </h3>
          <ul className="space-y-2">
            {candidates.map((track) => (
              <li
                key={trackKey(track)}
                className="flex items-start justify-between gap-2 border-b border-zinc-800 pb-2 text-sm"
              >
                <div>
                  <p className="break-words">{track.title}</p>
                  <ExternalCredit track={track} />
                </div>
                <button
                  type="button"
                  className="inline-action"
                  disabled={busy}
                  onClick={() => onRemove(track)}
                  aria-label={`Remove ${track.title}`}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="button button-primary"
          disabled={!reference || busy}
          onClick={run}
        >
          {candidates.length ? "Compare recordings" : "Analyze reference"}
        </button>
        {busy && (
          <button type="button" className="button" onClick={() => active.current?.abort()}>
            Stop
          </button>
        )}
      </div>
      {status && (
        <p role="status" className="text-sm text-emerald-300">
          {status}
        </p>
      )}
      {issues.length > 0 && (
        <ul role="alert" className="space-y-1 text-sm text-red-300">
          {issues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      )}
      {summary && (
        <dl className="grid grid-cols-2 gap-2 text-sm">
          <div>
            <dt className="muted">Analyzed excerpt</dt>
            <dd>{summary.seconds}s</dd>
          </div>
          <div>
            <dt className="muted">Estimated tempo</dt>
            <dd>{summary.tempo ? `${summary.tempo} BPM` : "No stable pulse"}</dd>
          </div>
          <div>
            <dt className="muted">Spectral centroid</dt>
            <dd>{Math.round(summary.centroidHz).toLocaleString()} Hz</dd>
          </div>
          <div>
            <dt className="muted">RMS level</dt>
            <dd>{summary.rmsDb.toFixed(1)} dBFS</dd>
          </div>
        </dl>
      )}
      {matches.length > 0 && (
        <section className="space-y-2" aria-label="Ranked audio matches">
          <h3 className="font-semibold">Ranked audio matches</h3>
          <ol className="space-y-2">
            {matches.map(({ track, score, features }) => (
              <li key={trackKey(track)} className="evidence space-y-1">
                <div className="flex justify-between gap-2">
                  <span className="break-words font-semibold">{track.title}</span>
                  <span className="tag">{score}/100</span>
                </div>
                <ExternalCredit track={track} />
                <p className="muted">
                  {features.tempo ? `${features.tempo} BPM · ` : ""}
                  {Math.round(features.centroidHz).toLocaleString()} Hz centroid
                </p>
              </li>
            ))}
          </ol>
        </section>
      )}
    </aside>
  );
}
