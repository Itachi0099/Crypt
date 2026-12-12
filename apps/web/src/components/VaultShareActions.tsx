"use client";

import { Copy, Link2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { apiRequest, describeError } from "@/lib/client-api";

export function VaultShareActions({
  collectionId,
  shareToken,
}: {
  collectionId: string;
  shareToken: string | null;
}) {
  const [path, setPath] = useState(shareToken ? `/share/${shareToken}` : null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [manual, setManual] = useState("");
  const [error, setError] = useState("");

  async function change(action: "enable" | "revoke") {
    setBusy(true);
    setMessage("");
    setError("");
    setManual("");
    try {
      const next = await apiRequest<{ path: string | null }>("/api/vault/share", "POST", {
        action,
        collectionId,
      });
      setPath(next.path);
      setMessage(next.path ? "Share link created." : "Share link turned off.");
    } catch (error) {
      setError(describeError(error));
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!path) return;
    const url = new URL(path, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setManual("");
      setMessage("Link copied.");
    } catch {
      setManual(url);
      setMessage("Select the share link and copy it.");
    }
  }

  return (
    <div className="space-y-2">
      <div className="highlight-actions">
        {path ? (
          <>
            <button
              className="button button-primary gap-2"
              type="button"
              onClick={copy}
              disabled={busy}
            >
              <Copy size={15} aria-hidden="true" /> Copy share link
            </button>
            <Link className="inline-action text-sm" href={path} prefetch={false}>
              Open shared collection
            </Link>
            <button
              className="button"
              type="button"
              onClick={() => void change("revoke")}
              disabled={busy}
            >
              Turn off sharing
            </button>
          </>
        ) : (
          <button
            className="button gap-2"
            type="button"
            onClick={() => void change("enable")}
            disabled={busy}
          >
            <Link2 size={15} aria-hidden="true" /> Share collection
          </button>
        )}
      </div>
      <p className="muted text-xs">
        Anyone with the link can view this collection while sharing is on.
      </p>
      {manual && (
        <label className="field max-w-lg">
          Share link
          <input readOnly value={manual} onFocus={(event) => event.currentTarget.select()} />
        </label>
      )}
      {message && (
        <p className="muted text-sm" role="status">
          {message}
        </p>
      )}
      {error && (
        <p className="text-sm text-amber-300" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
