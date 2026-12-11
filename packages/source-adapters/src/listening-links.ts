import type { ListeningLink, LiveKind } from "./live-types.js";
import { supportedPlatformRelationship } from "./platform-links.js";

const streaming = new Set([
  "free streaming",
  "streaming",
  "paid streaming",
  "streaming music",
  "spotify",
  "apple music",
  "deezer",
  "tidal",
  "youtube",
  "soundcloud",
  "bandcamp",
]);
const spotifyKinds = { track: "track", release: "album", artist: "artist", label: "" } as const;

export function listeningLink(
  kind: LiveKind,
  input: string,
  relation: string
): ListeningLink | undefined {
  const type = relation.trim().toLowerCase();
  const catalog = supportedPlatformRelationship(kind, input, type);
  if (catalog?.platform === "Bandcamp" || catalog?.platform === "SoundCloud")
    return { service: catalog.platform, url: catalog.url };
  if (!streaming.has(type) || input.length > 750) return undefined;

  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return undefined;
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.port)
    return undefined;

  const paths = url.pathname
    .replace(/^\/intl-[a-z-]+(?=\/)/u, "")
    .split("/")
    .filter(Boolean);
  const [category, id] = paths;
  if (
    url.hostname === "open.spotify.com" &&
    paths.length === 2 &&
    spotifyKinds[kind] === category &&
    /^[A-Za-z0-9]{22}$/u.test(id ?? "")
  ) {
    return { service: "Spotify", url: `https://open.spotify.com/${category}/${id}` };
  }

  if (url.hostname === "music.apple.com") {
    const match = url.pathname.match(
      /^\/(?:[a-z]{2}\/)?(album|song|artist)\/(?:[^/]+\/)?(\d+)\/?$/u
    );
    const songId = url.searchParams.get("i");
    const track = match?.[1] === "song" || (match?.[1] === "album" && /^\d+$/u.test(songId ?? ""));
    if (
      match &&
      ((kind === "track" && track) ||
        (kind === "release" && match[1] === "album" && !track && !songId) ||
        (kind === "artist" && match[1] === "artist"))
    ) {
      const target = new URL(url.pathname, "https://music.apple.com");
      if (songId && kind === "track") target.searchParams.set("i", songId);
      return { service: "Apple Music", url: target.href };
    }
  }

  if (kind === "track") {
    const videoId =
      url.hostname === "youtu.be" && paths.length === 1
        ? category
        : ["youtube.com", "www.youtube.com", "music.youtube.com"].includes(url.hostname) &&
            url.pathname === "/watch"
          ? url.searchParams.get("v")
          : undefined;
    if (videoId && /^[A-Za-z0-9_-]{11}$/u.test(videoId)) {
      return {
        service: url.hostname === "music.youtube.com" ? "YouTube Music" : "YouTube",
        url: `https://${url.hostname === "music.youtube.com" ? "music" : "www"}.youtube.com/watch?v=${videoId}`,
      };
    }
  }

  const service =
    url.hostname === "www.deezer.com"
      ? "Deezer"
      : url.hostname === "tidal.com"
        ? "TIDAL"
        : undefined;
  if (service) {
    const path = url.pathname.replace(/^\/(?:[a-z]{2}|browse)(?=\/)/u, "");
    const match = path.match(/^\/(track|album|artist)\/(\d+)\/?$/u);
    if (match && match[1] === spotifyKinds[kind])
      return { service, url: `https://${url.hostname}${path}` };
  }
  return undefined;
}
