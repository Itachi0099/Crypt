"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { MAX_TASTE_SEED_LENGTH, MAX_TASTE_SEEDS, tasteSeedHref, tasteSeeds } from "@/lib/taste-map";

export function TasteMapStarter() {
  const [seeds, setSeeds] = useState<string[]>();
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const names = tasteSeeds(data.getAll("artist").map(String));
    setSeeds(names);
    setError(names.length ? "" : "Enter at least one artist you listen to.");
  }

  return (
    <section className="taste-panel" aria-labelledby="taste-starter-title">
      <p className="studio-label">Your starting points</p>
      <h2 id="taste-starter-title">Start with artists you know</h2>
      <p>Add up to three names. Pick one to search in CRYPT when you’re ready.</p>
      <form className="taste-form" onSubmit={submit}>
        <div className="taste-fields">
          {Array.from({ length: MAX_TASTE_SEEDS }, (_, index) => (
            <label key={index}>
              Artist {index + 1}
              <input
                type="text"
                name="artist"
                maxLength={MAX_TASTE_SEED_LENGTH}
                autoComplete="off"
                aria-describedby={error ? "taste-error" : undefined}
              />
            </label>
          ))}
        </div>
        <button type="submit" className="studio-cta">
          Show starting points <ArrowRight size={16} aria-hidden="true" />
        </button>
        {error && (
          <p id="taste-error" role="alert">
            {error}
          </p>
        )}
      </form>
      {seeds && seeds.length > 0 && (
        <section aria-label="Artist starting points" className="taste-results" aria-live="polite">
          <p>
            These are search seeds, not verified identities. Check a release or credit you recognize
            before starting an excavation.
          </p>
          <ul className="taste-seeds">
            {seeds.map((name) => (
              <li key={name}>
                <Link className="studio-link" href={tasteSeedHref(name)} prefetch={false}>
                  Search <bdi>{name}</bdi> <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}
