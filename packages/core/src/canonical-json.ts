import { createHash } from "node:crypto";

/**
 * Sorts object keys recursively to ensure deterministic serialization.
 */
export function sortKeysRecursively(value: unknown): unknown {
  if (value === null || typeof value !== "object") {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map(sortKeysRecursively);
  }

  const record = value as Record<string, unknown>;
  const sortedKeys = Object.keys(record).sort();
  const sortedObj: Record<string, unknown> = {};

  for (const key of sortedKeys) {
    const val = record[key];
    if (val !== undefined) {
      sortedObj[key] = sortKeysRecursively(val);
    }
  }

  return sortedObj;
}

/**
 * Serializes an object to canonical JSON with sorted keys and normalized strings.
 */
export function canonicalJson(value: unknown): string {
  const sorted = sortKeysRecursively(value);
  return JSON.stringify(sorted);
}

/**
 * Computes a deterministic SHA-256 hash of a canonical JSON payload.
 */
export function canonicalSha256(value: unknown): string {
  const jsonStr = canonicalJson(value);
  return createHash("sha256").update(jsonStr, "utf8").digest("hex");
}
