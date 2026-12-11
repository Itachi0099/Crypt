import { CatalogError, classifyPlatformUrl, publicUserAgent } from "@crypt/source-adapters";

const metadataLimit = 192 * 1024;
type Player = { url: string; kind: "album" | "track" };
const recent = new Map<string, { player: Player; expires: number }>();

/** Reads public embed metadata, then constructs a fixed-origin player URL. */
export function publishedBandcampPlayer(html: string, kind: Player["kind"]): Player | undefined {
  for (const tag of html.matchAll(/<meta\s+[^>]*>/giu)) {
    const attributes = new Map(
      [...tag[0].matchAll(/([\w:-]+)\s*=\s*["']([^"']*)["']/gu)].map(([, name, value]) => [
        name!.toLowerCase(),
        value!,
      ])
    );
    const property = attributes.get("property") ?? attributes.get("name");
    if (
      property !== "og:video" &&
      property !== "og:video:secure_url" &&
      property !== "twitter:player"
    )
      continue;
    const raw = attributes.get("content");
    if (!raw) continue;
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      continue;
    }
    if (
      url.origin !== "https://bandcamp.com" ||
      url.username ||
      url.password ||
      !url.pathname.startsWith("/EmbeddedPlayer/")
    )
      continue;
    const id = url.pathname
      .split("/")
      .find((part) => new RegExp(`^${kind}=[1-9]\\d{0,11}$`, "u").test(part));
    if (id)
      return {
        kind,
        url: `https://bandcamp.com/EmbeddedPlayer/${id}/size=large/bgcol=171411/linkcol=efad76/tracklist=${kind === "album"}/artwork=small/transparent=true/`,
      };
  }
}

export async function bandcampPlayer(input: string, clientSignal: AbortSignal) {
  const destination = classifyPlatformUrl(input);
  if (destination?.platform !== "Bandcamp" || !["track", "release"].includes(destination.pageKind))
    throw new CatalogError(400, "Choose a Bandcamp track or album.");
  const kind = destination.pageKind === "track" ? "track" : "album";
  const cached = recent.get(destination.url);
  if (cached && cached.expires > Date.now()) return cached.player;

  let url = destination.url;
  const signal = AbortSignal.any([clientSignal, AbortSignal.timeout(8_000)]);
  for (let hop = 0; hop < 3; hop++) {
    const response = await fetch(url, {
      cache: "no-store",
      redirect: "manual",
      signal,
      headers: { Accept: "text/html", "User-Agent": publicUserAgent() },
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      await response.body?.cancel();
      if (!location) break;
      const redirected = classifyPlatformUrl(new URL(location, url).href);
      if (
        redirected?.platform !== "Bandcamp" ||
        redirected.pageKind !== destination.pageKind ||
        url === redirected.url
      )
        break;
      url = redirected.url;
      continue;
    }
    if (
      !response.ok ||
      !response.body ||
      !response.headers.get("content-type")?.includes("text/html")
    ) {
      await response.body?.cancel();
      break;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let html = "";
    let bytes = 0;
    try {
      for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
        html += decoder.decode(chunk.value.subarray(0, metadataLimit - bytes), { stream: true });
        bytes += chunk.value.byteLength;
        if (bytes >= metadataLimit || html.includes("</head>")) break;
      }
    } finally {
      await reader.cancel().catch(() => {});
      reader.releaseLock();
    }
    const player = publishedBandcampPlayer(html.split("</head>", 1)[0]!, kind);
    if (player) {
      if (recent.size >= 250) {
        const first = recent.keys().next();
        if (!first.done) recent.delete(first.value);
      }
      recent.set(destination.url, { player, expires: Date.now() + 15 * 60_000 });
      return player;
    }
    break;
  }
  throw new CatalogError(
    404,
    "An embedded player is unavailable for this release. You can open it on Bandcamp."
  );
}
