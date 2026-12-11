import { z } from "zod";
import type { LiveKind } from "./live-types.js";

export const platformName = z.enum(["Bandcamp", "SoundCloud", "Discogs"]);
export type PlatformName = z.infer<typeof platformName>;

export const platformDestination = z.object({
  platform: platformName,
  url: z.string().url(),
  pageKind: z.enum(["profile", "label", "track", "release", "master"]),
});
export type PlatformDestination = z.infer<typeof platformDestination>;

export const platformRelationship = platformDestination.extend({ relation: z.string() });
export type PlatformRelationship = z.infer<typeof platformRelationship>;

const handle = /^[a-z0-9][a-z0-9_-]*$/i;
const servicePaths = new Set([
  "about",
  "tracks",
  "albums",
  "sets",
  "likes",
  "reposts",
  "followers",
  "following",
  "discover",
  "search",
  "stream",
  "charts",
  "you",
  "settings",
  "upload",
  "terms-of-use",
  "imprint",
  "pages",
  "stations",
  "tags",
  "people",
]);
const bandcampServiceHosts = new Set([
  "www",
  "daily",
  "get",
  "help",
  "blog",
  "support",
  "bandcamp",
  "static",
]);

export function classifyPlatformUrl(input: string): PlatformDestination | undefined {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return undefined;
  }
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.port ||
    url.href.length > 700
  )
    return undefined;
  const host = url.hostname.toLowerCase();
  // Keep identifiers exact, but drop tracking parameters, fragments, and trailing slashes.
  const parts = url.pathname.replace(/^\//, "").replace(/\/+$/, "").split("/").filter(Boolean);
  const [first, second, third] = parts;
  if (
    host.endsWith(".bandcamp.com") &&
    host.split(".").length === 3 &&
    !bandcampServiceHosts.has(host.split(".")[0]!)
  ) {
    if (!parts.length)
      return { platform: "Bandcamp", url: `https://${host}/`, pageKind: "profile" };
    if (
      first &&
      second &&
      (first === "album" || first === "track") &&
      parts.length === 2 &&
      handle.test(second)
    ) {
      return {
        platform: "Bandcamp",
        url: `https://${host}/${first}/${second}`,
        pageKind: first === "album" ? "release" : "track",
      };
    }
  }
  if (["soundcloud.com", "www.soundcloud.com", "m.soundcloud.com"].includes(host)) {
    if (!first || !handle.test(first) || servicePaths.has(first.toLowerCase())) return undefined;
    const base = `https://soundcloud.com/${first.toLowerCase()}`;
    if (parts.length === 1) return { platform: "SoundCloud", url: base, pageKind: "profile" };
    if (parts.length === 3 && second === "sets" && third && handle.test(third)) {
      return {
        platform: "SoundCloud",
        url: `${base}/sets/${third.toLowerCase()}`,
        pageKind: "release",
      };
    }
    if (
      parts.length === 2 &&
      second &&
      handle.test(second) &&
      !servicePaths.has(second.toLowerCase())
    ) {
      return { platform: "SoundCloud", url: `${base}/${second.toLowerCase()}`, pageKind: "track" };
    }
  }
  if (["discogs.com", "www.discogs.com"].includes(host)) {
    const offset = first && /^[a-z]{2}$/.test(first) ? 1 : 0;
    const type = parts[offset];
    const id = parts[offset + 1]?.match(/^([1-9]\d{0,11})(?:-.+)?$/)?.[1];
    if (!id || parts.length !== offset + 2) return undefined;
    if (type === "artist" || type === "label" || type === "release" || type === "master") {
      return {
        platform: "Discogs",
        url: `https://www.discogs.com/${type}/${id}`,
        pageKind: type === "artist" ? "profile" : type,
      };
    }
  }
  return undefined;
}

const allowedRelations = new Set([
  "bandcamp",
  "soundcloud",
  "discogs",
  "free streaming",
  "streaming",
  "purchase for download",
  "free download",
  "download for free",
  "download purchase",
  "official homepage",
  "discography entry",
  "mail order",
  "purchase for mail-order",
]);

export function matchesPlatformEntity(kind: LiveKind, destination: PlatformDestination) {
  switch (kind) {
    case "artist":
      return destination.pageKind === "profile";
    case "label":
      return (
        destination.pageKind === "label" ||
        (destination.platform === "Bandcamp" && destination.pageKind === "profile")
      );
    case "track":
      return destination.pageKind === "track";
    case "release":
      return destination.pageKind === "release" || destination.pageKind === "master";
  }
}

export function supportedPlatformRelationship(
  kind: LiveKind,
  url: string,
  relation: string
): PlatformRelationship | undefined {
  const name = relation.trim().toLowerCase();
  const destination = classifyPlatformUrl(url);
  return destination && allowedRelations.has(name) && matchesPlatformEntity(kind, destination)
    ? { ...destination, relation: name }
    : undefined;
}
