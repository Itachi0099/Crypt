"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiRequest, describeError } from "@/lib/client-api";
import type { CatalogRef } from "@/lib/real-catalog";

export function ExcavateButton({
  catalog,
  children = "Start excavation",
}: {
  catalog: CatalogRef;
  children?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function start() {
    setBusy(true);
    setError("");
    try {
      const { id } = await apiRequest<{ id: string }>("/api/investigations", "POST", { catalog });
      router.push(`/investigate?run=${id}`);
    } catch (error) {
      setError(describeError(error));
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1">
      <button type="button" className="button button-primary" onClick={start} disabled={busy}>
        {busy ? "Starting…" : children}
      </button>
      {error && (
        <p role="alert" className="text-sm text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
