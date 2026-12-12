"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiRequest, describeError } from "@/lib/client-api";

export function VaultSuggestionReview({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reviewed, setReviewed] = useState(false);
  async function review(decision: "approved" | "declined") {
    if (busy || reviewed) return;
    setBusy(true);
    setError("");
    try {
      await apiRequest("/api/vault/suggestions/review", "POST", { id, decision });
      setReviewed(true);
      router.refresh();
    } catch (error) {
      setError(describeError(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-2">
      <div className="highlight-actions">
        <button
          className="button button-primary"
          type="button"
          aria-label={`Approve ${title}`}
          disabled={busy || reviewed}
          onClick={() => void review("approved")}
        >
          Approve
        </button>
        <button
          className="button"
          type="button"
          aria-label={`Decline ${title}`}
          disabled={busy || reviewed}
          onClick={() => void review("declined")}
        >
          Decline
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-amber-300">
          {error}
        </p>
      )}
    </div>
  );
}
