"use client";

import { useState, type FormEvent } from "react";
import { apiRequest, describeError } from "@/lib/client-api";

export function VaultSuggestionForm({ token }: { token: string }) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    setStatus("");
    setError("");
    try {
      await apiRequest("/api/vault/suggestions", "POST", {
        token,
        title: fields.get("title"),
        url: fields.get("url"),
        note: fields.get("note"),
      });
      form.reset();
      setStatus("Suggestion sent for review.");
    } catch (error) {
      setError(describeError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="panel space-y-3">
      <summary className="cursor-pointer font-semibold">Suggest a track</summary>
      <p className="muted text-sm">
        The owner reviews suggestions before adding them to the collection.
      </p>
      <form onSubmit={submit} className="space-y-3">
        <label className="field">
          Track title
          <input name="title" required maxLength={160} />
        </label>
        <label className="field">
          Public music link
          <input
            name="url"
            type="url"
            required
            maxLength={700}
            placeholder="https://…"
            aria-describedby="suggestion-sources"
          />
        </label>
        <p id="suggestion-sources" className="muted text-xs">
          Bandcamp, SoundCloud, Internet Archive, or MusicBrainz.
        </p>
        <label className="field">
          Why it fits (optional)
          <textarea
            className="rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2"
            name="note"
            maxLength={280}
            rows={3}
            aria-describedby="suggestion-note"
          />
        </label>
        <p id="suggestion-note" className="muted text-xs">
          The note appears in the shared collection if the suggestion is approved.
        </p>
        <button className="button button-primary" disabled={busy}>
          {busy ? "Sending…" : "Send suggestion"}
        </button>
        {status && (
          <p role="status" className="muted text-sm">
            {status}
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-amber-300">
            {error}
          </p>
        )}
      </form>
    </details>
  );
}
