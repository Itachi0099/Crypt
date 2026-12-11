import { createHash, randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { prisma } from "@crypt/database";
import {
  CatalogError,
  lookupMusicBrainz as lookup,
  lookupMusicBrainzPlatform as lookupPlatform,
  publicUserAgent,
  searchMusicBrainz as search,
} from "@crypt/source-adapters";

const source = "MusicBrainz";
const maxWaitMs = 6_000;
const connections = new Map<string, Promise<unknown>>();

async function cachedResponse(key: string) {
  const [row] = await prisma.$queryRaw<{ data: unknown; fresh: boolean }[]>`
    SELECT "data", "freshUntil" > CURRENT_TIMESTAMP AS "fresh"
    FROM "CatalogResponse"
    WHERE "key" = ${key} AND "expiresAt" > CURRENT_TIMESTAMP
  `;
  return row;
}

function retryMilliseconds(header: string | null) {
  if (!header) return 10_000;
  const delay = /^\d+$/.test(header) ? Number(header) * 1000 : Date.parse(header) - Date.now();
  return Number.isFinite(delay) ? Math.min(86_400_000, Math.max(2_000, delay)) : 10_000;
}

// The atomic claim spaces request starts across all running instances. A crashed
// worker leaves a short lease, and only the worker that claimed it can release it.
async function claim(token: string) {
  const rows = await prisma.$queryRaw<{ source: string }[]>`
    INSERT INTO "CatalogRequestGate" ("source", "token", "leaseUntil", "nextAt")
    VALUES (${source}, ${token}, CURRENT_TIMESTAMP + INTERVAL '15 seconds',
      CURRENT_TIMESTAMP + INTERVAL '1.2 seconds')
    ON CONFLICT ("source") DO UPDATE SET
      "token" = EXCLUDED."token",
      "leaseUntil" = EXCLUDED."leaseUntil",
      "nextAt" = EXCLUDED."nextAt"
    WHERE "CatalogRequestGate"."leaseUntil" <= CURRENT_TIMESTAMP
      AND "CatalogRequestGate"."nextAt" <= CURRENT_TIMESTAMP
    RETURNING "source"
  `;
  return rows.length > 0;
}

async function fetchAndCache(url: URL, key: string, token: string) {
  let cooldown = 0;
  try {
    const recent = await cachedResponse(key);
    if (recent?.fresh) return recent.data;
    const response = await fetch(url, {
      cache: "no-store",
      redirect: "error",
      headers: { Accept: "application/json", "User-Agent": publicUserAgent() },
      signal: AbortSignal.timeout(8_000),
    });
    if (response.status === 429 || response.status === 503) {
      cooldown = retryMilliseconds(response.headers.get("retry-after"));
      throw new CatalogError(429, "MusicBrainz is busy. Try this source again shortly.", cooldown);
    }
    if (response.status === 404)
      throw new CatalogError(404, "MusicBrainz could not find that record.");
    if (!response.ok) throw new CatalogError(502, "MusicBrainz could not complete the request.");

    const data: unknown = await response.json();
    const freshSeconds = url.searchParams.has("query") ? 600 : 3600;
    await prisma.$executeRaw`
      INSERT INTO "CatalogResponse" ("key", "data", "freshUntil", "expiresAt")
      VALUES (${key}, ${JSON.stringify(data)}::jsonb,
        CURRENT_TIMESTAMP + (${freshSeconds}::int * INTERVAL '1 second'),
        CURRENT_TIMESTAMP + INTERVAL '1 day')
      ON CONFLICT ("key") DO UPDATE SET "data" = EXCLUDED."data",
        "freshUntil" = EXCLUDED."freshUntil", "expiresAt" = EXCLUDED."expiresAt"
    `;
    await prisma.$executeRaw`
      DELETE FROM "CatalogResponse" WHERE "key" IN (
        SELECT "key" FROM "CatalogResponse" WHERE "expiresAt" <= CURRENT_TIMESTAMP
        ORDER BY "expiresAt" LIMIT 50
      )
    `;
    return data;
  } finally {
    await prisma.$executeRaw`
      UPDATE "CatalogRequestGate" SET "leaseUntil" = CURRENT_TIMESTAMP, "token" = NULL,
        "nextAt" = GREATEST("nextAt", CURRENT_TIMESTAMP + (${Math.max(1200, cooldown)}::bigint * INTERVAL '1 millisecond'))
      WHERE "source" = ${source} AND "token" = ${token}
    `;
  }
}

async function sharedRequest(url: URL, key: string) {
  const token = randomUUID();
  const deadline = Date.now() + maxWaitMs;
  let cached = await cachedResponse(key);
  while (!cached?.fresh) {
    if (await claim(token)) {
      try {
        return await fetchAndCache(url, key, token);
      } catch (error) {
        if (cached && (!(error instanceof CatalogError) || error.status !== 404))
          return cached.data;
        throw error;
      }
    }
    if (cached) return cached.data;
    const [gate] = await prisma.$queryRaw<{ waitMs: number }[]>`
      SELECT GREATEST(0, LEAST(2147483647,
        EXTRACT(EPOCH FROM ("nextAt" - CURRENT_TIMESTAMP)) * 1000))::int AS "waitMs"
      FROM "CatalogRequestGate" WHERE "source" = ${source}
    `;
    if (Date.now() >= deadline || (gate?.waitMs ?? 0) > deadline - Date.now())
      throw new CatalogError(
        429,
        "MusicBrainz is busy. Try this source again shortly.",
        gate?.waitMs
      );
    await sleep(Math.max(400, gate?.waitMs ?? 0) + Math.floor(Math.random() * 150));
    cached = await cachedResponse(key);
  }
  return cached.data;
}

function request(url: URL) {
  const key = createHash("sha256").update(url.href).digest("hex");
  const existing = connections.get(key);
  if (existing) return existing;
  if (connections.size >= 16)
    throw new CatalogError(429, "MusicBrainz is busy. Try this source again shortly.");
  const operation = sharedRequest(url, key)
    .catch((error: unknown) => {
      if (error instanceof CatalogError) throw error;
      throw new CatalogError(502, "MusicBrainz is temporarily unavailable.");
    })
    .finally(() => connections.delete(key));
  connections.set(key, operation);
  return operation;
}

export const searchMusicBrainz = (input: Parameters<typeof search>[0]) => search(input, request);
export const lookupMusicBrainz = (kind: Parameters<typeof lookup>[0], id: string) =>
  lookup(kind, id, request);
export const lookupMusicBrainzPlatform = (url: string) => lookupPlatform(url, request);
