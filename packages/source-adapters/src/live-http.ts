export class CatalogError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly retryAfterMs?: number
  ) {
    super(message);
  }
}

/** Coalesces matching requests, expires old responses, and spaces request starts per source. */
export function catalogClient(name: string, intervalMs: number, userAgent: () => string) {
  const cache = new Map<string, { until: number; data: unknown }>();
  const pending = new Map<string, Promise<unknown>>();
  let nextAt = 0;
  let blockedUntil = 0;

  return async function request(url: URL): Promise<unknown> {
    const key = url.href;
    const cached = cache.get(key);
    if (cached && cached.until > Date.now()) return cached.data;
    const existing = pending.get(key);
    if (existing) return existing;

    const now = Date.now();
    if (blockedUntil > now || pending.size >= 8 || nextAt - now > 5000) {
      throw new CatalogError(
        429,
        `${name} is busy. Try again shortly.`,
        Math.max(0, blockedUntil - Date.now())
      );
    }
    const at = Math.max(now, nextAt);
    nextAt = at + intervalMs;

    const operation = (async () => {
      if (at > now) await new Promise((resolve) => setTimeout(resolve, at - now));
      if (blockedUntil > Date.now())
        throw new CatalogError(
          429,
          `${name} is busy. Try again shortly.`,
          Math.max(0, blockedUntil - Date.now())
        );
      try {
        const response = await fetch(url, {
          headers: { Accept: "application/json", "User-Agent": userAgent() },
          cache: "no-store",
          signal: AbortSignal.timeout(10_000),
        });
        if (response.status === 429 || response.status === 503) {
          const retry = response.headers.get("retry-after");
          const delay =
            retry && /^\d+$/.test(retry)
              ? Number(retry) * 1000
              : retry
                ? Date.parse(retry) - Date.now()
                : 1500;
          blockedUntil = Date.now() + Math.max(1500, Math.min(delay || 1500, 60_000));
          throw new CatalogError(
            429,
            `${name} is temporarily rate limited. Try again shortly.`,
            blockedUntil - Date.now()
          );
        }
        if (response.status === 404)
          throw new CatalogError(404, `${name} could not find that record.`);
        if (!response.ok) throw new CatalogError(502, `${name} could not complete the request.`);
        const data: unknown = await response.json();
        cache.delete(key);
        cache.set(key, { data, until: Date.now() + 300_000 });
        if (cache.size > 100) {
          const oldest = cache.keys().next().value;
          if (oldest) cache.delete(oldest);
        }
        return data;
      } catch (error) {
        if (error instanceof CatalogError) throw error;
        throw new CatalogError(502, `${name} is temporarily unavailable.`);
      }
    })();
    pending.set(key, operation);
    try {
      return await operation;
    } finally {
      pending.delete(key);
    }
  };
}

export function quoteSearch(value: string) {
  return `"${value.replace(/[\\"]/g, "\\$&")}"`;
}

export function publicUserAgent() {
  return (
    process.env["CRYPT_CATALOG_USER_AGENT"]?.trim() ||
    "Crypt/0.1 (https://github.com/Itachi0099/Crypt)"
  );
}
