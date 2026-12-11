import { lookupMusicBrainz } from "@/lib/musicbrainz";
import { toCaseFoldedKey } from "@crypt/core";
import {
  archiveTracks,
  CatalogError,
  classifyPlatformUrl,
  searchInternetArchive,
  type ArchiveTrack,
  type ListeningLink,
  type LiveResult,
} from "@crypt/source-adapters";
import { discogsMasterEdition, lookupDiscogsEdition } from "./platform-provider";
import type { RealNode } from "./real-catalog";

const key = (value: string) =>
  toCaseFoldedKey(value.trim())
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
const year = (date?: string) => date?.match(/^\d{4}/u)?.[0];

function sameRelease(
  title: string,
  credits: readonly string[],
  date: string | undefined,
  entry: LiveResult
) {
  const names = new Set(credits.map(key));
  if (!entry.credits.some((credit) => names.has(key(credit)))) return false;
  const actual = key(entry.name.replace(/^\[[^\]]+\]\s*/u, ""));
  const expected = key(title);
  const titleMatches =
    actual === expected || [...names].some((artist) => actual === `${artist} ${expected}`);
  return titleMatches && (!year(date) || !year(entry.date) || year(date) === year(entry.date));
}

interface ListeningRecord {
  title: string;
  credits: readonly string[];
  date?: string;
  links: ListeningLink[];
}

type HighlightResult =
  | { track: ArchiveTrack; matched: boolean }
  | { links: ListeningLink[]; query: string; temporary?: boolean };

async function listeningRecord(node: RealNode): Promise<ListeningRecord> {
  const ref = node.ref;
  if (ref.provider === "musicbrainz") {
    const record = await lookupMusicBrainz(ref.kind, ref.id);
    return {
      title: record.name,
      credits: record.credits,
      date: record.date,
      links: record.listeningLinks ?? [],
    };
  }
  if (ref.provider === "platform" && ref.kind === "release") {
    const destination = classifyPlatformUrl(ref.url);
    if (destination?.platform === "Discogs") {
      const id = Number(new URL(destination.url).pathname.split("/").at(-1));
      const edition = await lookupDiscogsEdition(
        destination.pageKind === "master" ? await discogsMasterEdition(id) : id
      );
      return {
        title: edition.title,
        credits: edition.artists.map(({ name }) => name),
        date: edition.year ? String(edition.year) : undefined,
        links: [],
      };
    }
  }
  return { title: node.name, credits: [], links: [] };
}

async function matchingArchiveTrack(node: RealNode, record: ListeningRecord, signal: AbortSignal) {
  const { title, date } = record;
  const artists = record.credits;
  if (!artists.length || !key(title) || (node.kind !== "Track" && node.kind !== "Release"))
    return undefined;
  signal.throwIfAborted();
  const isTrack = node.kind === "Track";
  const entries = await searchInternetArchive(
    (isTrack ? artists[0]! : title).slice(0, 120),
    isTrack,
    true
  );
  const candidates = entries
    .filter((entry) =>
      isTrack
        ? entry.credits.some((credit) => artists.some((artist) => key(credit) === key(artist)))
        : sameRelease(title, artists, date, entry)
    )
    .slice(0, isTrack ? 5 : 2);

  for (const candidate of candidates) {
    signal.throwIfAborted();
    try {
      const tracks = await archiveTracks(candidate.id);
      const track = isTrack ? tracks.find((entry) => key(entry.title) === key(title)) : tracks[0];
      if (track) return track;
    } catch (error) {
      if (!(error instanceof CatalogError) || error.status !== 404) throw error;
    }
  }
  return undefined;
}

export async function recordingForHighlight(
  node: RealNode,
  signal: AbortSignal
): Promise<HighlightResult> {
  const ref = node.ref;
  if (ref.provider === "archive") {
    const tracks = await archiveTracks(ref.item);
    const track = ref.file ? tracks.find(({ file }) => file === ref.file) : tracks[0];
    return track ? { track, matched: false } : { links: [], query: node.name };
  }

  const record = await listeningRecord(node);
  record.credits = record.credits.filter(
    (credit) => key(credit) && !/^(?:various|various artists|unknown artist)$/.test(key(credit))
  );
  const query = [...record.credits.slice(0, 2), record.title].join(" ").slice(0, 180);
  try {
    const track = await matchingArchiveTrack(node, record, signal);
    return track ? { track, matched: true } : { links: record.links, query };
  } catch (error) {
    signal.throwIfAborted();
    if (error instanceof CatalogError) return { links: record.links, query, temporary: true };
    throw error;
  }
}
