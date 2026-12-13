import { toCaseFoldedKey } from "@crypt/core/case-folding";
import { MAX_TASTE_SEEDS, normalizeTasteSeed } from "./taste-map";

/** Deduplicate submitted labels for this form only. This does not resolve catalog identities. */
export function tasteSeeds(values: string[]) {
  const seen = new Set<string>();
  const seeds: string[] = [];
  for (const value of values) {
    const name = normalizeTasteSeed(value);
    if (!name) continue;
    const key = toCaseFoldedKey(name);
    if (seen.has(key)) continue;
    seen.add(key);
    seeds.push(name);
    if (seeds.length === MAX_TASTE_SEEDS) break;
  }
  return seeds;
}
