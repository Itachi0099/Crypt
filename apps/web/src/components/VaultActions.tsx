"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { apiRequest, describeError } from "@/lib/client-api";

export function VaultActions({
  action,
  id,
  title,
}: {
  action: "create" | "rename" | "remove";
  id?: string;
  title?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = event.currentTarget;
    try {
      await apiRequest("/api/vault", "POST", {
        action,
        id,
        title: new FormData(form).get("title"),
        origin: new FormData(form).get("origin") ?? undefined,
      });
      if (action === "create") form.reset();
      router.refresh();
    } catch (error) {
      setError(describeError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
      {action !== "remove" && (
        <label className="field">
          {action === "create" ? "New collection name" : "Collection name"}
          <input name="title" required maxLength={80} defaultValue={title} />
        </label>
      )}
      {action === "create" && (
        <label className="field">
          Collection type
          <select name="origin">
            <option value="real">Live</option>
            <option value="demo">Demo</option>
          </select>
        </label>
      )}
      <button className={action === "create" ? "button button-primary" : "button"} disabled={busy}>
        {action === "create" ? "Create collection" : action === "rename" ? "Rename" : "Remove"}
      </button>
      {error && (
        <p role="alert" className="text-red-300">
          {error}
        </p>
      )}
    </form>
  );
}
