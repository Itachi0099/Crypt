import { createHash } from "node:crypto";

/** Prepares JSON-compatible data with NFC string values and stable object keys. */
export function sortKeysRecursively(value: unknown): unknown {
  if (typeof value === "string") {
    return value.normalize("NFC");
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(sortKeysRecursively);
  }

  const record = value as Record<string, unknown>;
  return Object.fromEntries(
    Object.keys(record)
      .sort()
      .flatMap((key) => {
        const item = record[key];
        return item === undefined ? [] : [[key, sortKeysRecursively(item)]];
      })
  );
}

function serialize(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${Array.from(value, serialize).join(",")}]`;
  }
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${serialize(record[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

export function canonicalJson(value: unknown): string {
  return serialize(sortKeysRecursively(value));
}

export function canonicalSha256(value: unknown): string {
  return createHash("sha256").update(canonicalJson(value), "utf8").digest("hex");
}
