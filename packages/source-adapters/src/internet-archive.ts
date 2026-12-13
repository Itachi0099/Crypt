import { z } from "zod";
import { catalogClient, CatalogError, publicUserAgent, quoteSearch } from "./live-http.js";
import { MAX_AUDIO_BYTES, type ArchiveTrack, type LiveResult } from "./live-types.js";

const request = catalogClient("Internet Archive", 300, publicUserAgent);
const endpoint = "https://archive.org";
export const archiveIdentifier = z.string().regex(/^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,119}$/);
const text = z.union([z.string(), z.array(z.string())]).nullish();
const archiveItem = z.object({
  identifier: archiveIdentifier,
  title: text,
  creator: text,
  date: text,
  subject: text,
  licenseurl: text,
});
const archiveSearch = z.object({ response: z.object({ docs: z.array(z.unknown()) }) });
const archiveMetadata = z.object({
  is_dark: z.boolean().nullish(),
  metadata: archiveItem.extend({
    mediatype: z.string().optional(),
    noindex: z.union([z.string(), z.boolean()]).optional(),
  }),
  files: z.array(z.unknown()),
});
const fileSchema = z.object({
  name: z.string().min(1).max(255),
  size: z.coerce.number().int().positive(),
  title: text,
  private: z.union([z.string(), z.boolean()]).optional(),
  length: z.union([z.number(), z.string()]).optional(),
  original: z.string().optional(),
  md5: z
    .string()
    .regex(/^[a-f0-9]{32}$/i)
    .optional()
    .catch(undefined),
});
const toStrings = (value: z.infer<typeof text>) =>
  (Array.isArray(value) ? value : value ? [value] : [])
    .map((entry) => entry.trim())
    .filter(Boolean);
const audioMime: Readonly<Record<string, string>> = {
  mp3: "audio/mpeg",
  flac: "audio/flac",
  ogg: "audio/ogg",
  m4a: "audio/mp4",
  wav: "audio/wav",
  opus: "audio/ogg",
};

export function openAudioLicense(license: string): string | undefined {
  try {
    const url = new URL(license);
    if (
      !["http:", "https:"].includes(url.protocol) ||
      !["creativecommons.org", "www.creativecommons.org"].includes(url.hostname) ||
      url.port ||
      url.username ||
      url.password
    )
      return undefined;
    const path = url.pathname.match(
      /^\/(?:licenses\/(?:by|by-sa)\/(?:1\.0|2\.0|2\.5|3\.0|4\.0)|publicdomain\/zero\/1\.0)\/?$/
    );
    return path ? `https://creativecommons.org${url.pathname.replace(/\/?$/, "/")}` : undefined;
  } catch {
    return undefined;
  }
}

const indexedLicenses = ["by/3.0", "by/4.0", "by-sa/3.0", "by-sa/4.0", "zero/1.0"].flatMap((code) =>
  ["https", "http"].map(
    (protocol) =>
      `licenseurl:${quoteSearch(`${protocol}://creativecommons.org/${code.startsWith("zero") ? "publicdomain" : "licenses"}/${code}/`)}`
  )
);

export async function searchInternetArchive(
  query: string,
  artistCredit = false,
  audioOnly = false,
  subjectOnly = false
): Promise<LiveResult[]> {
  const search = new URL("/advancedsearch.php", endpoint);
  const term = quoteSearch(query);
  const matches = subjectOnly
    ? `subject:${term}`
    : artistCredit
      ? `creator:${term}`
      : `(title:${term} OR creator:${term} OR subject:${term})`;
  const criteria = ["collection:netlabels", "mediatype:audio"];
  if (query) criteria.push(matches);
  if (audioOnly) criteria.push(`(${indexedLicenses.join(" OR ")})`);
  search.searchParams.set("q", criteria.join(" AND "));
  search.searchParams.set("rows", "24");
  search.searchParams.set("output", "json");
  for (const field of ["identifier", "title", "creator", "date", "subject", "licenseurl"])
    search.searchParams.append("fl[]", field);

  const parsed = archiveSearch.safeParse(await request(search));
  if (!parsed.success)
    throw new CatalogError(502, "Internet Archive returned an unexpected search response.");
  return parsed.data.response.docs.flatMap((entry) => {
    const value = archiveItem.safeParse(entry);
    if (!value.success) return [];
    const tags = archiveSubjects(value.data.subject);
    const matched =
      subjectOnly && tags.find((tag) => tag.toLowerCase() === query.trim().toLowerCase());
    if (subjectOnly && !matched) return [];
    const release = toArchiveRelease(value.data);
    if (matched) release.tags = [matched, ...tags.filter((tag) => tag !== matched)].slice(0, 8);
    return audioOnly && !release.licenseUrl ? [] : [release];
  });
}

function archiveSubjects(subject: z.infer<typeof text>) {
  return toStrings(subject)
    .flatMap((tag) => tag.split(";"))
    .map((tag) => tag.trim())
    .filter(Boolean);
}

function toArchiveRelease(item: z.infer<typeof archiveItem>): LiveResult {
  const { identifier, title, creator, date, subject, licenseurl } = item;
  return {
    id: identifier,
    kind: "release",
    source: "Internet Archive",
    url: `${endpoint}/details/${identifier}`,
    name: toStrings(title)[0] ?? identifier,
    credits: toStrings(creator).slice(0, 6),
    related: [],
    date: toStrings(date)[0],
    tags: archiveSubjects(subject).slice(0, 8),
    archivedReleaseId: identifier,
    licenseUrl: catalogLicense(licenseurl),
  };
}

async function getArchiveMetadata(archiveId: string) {
  archiveIdentifier.parse(archiveId);
  const data = archiveMetadata.safeParse(
    await request(new URL(`/metadata/${archiveId}`, endpoint))
  );
  if (!data.success) throw new CatalogError(404, "Internet Archive did not return this item.");
  const { metadata, is_dark } = data.data;
  if (
    is_dark ||
    (metadata.noindex && metadata.noindex !== "false") ||
    metadata.mediatype !== "audio"
  ) {
    throw new CatalogError(404, "This Internet Archive audio item is unavailable.");
  }
  return data.data;
}

export async function lookupArchiveRelease(archiveId: string): Promise<LiveResult> {
  return toArchiveRelease((await getArchiveMetadata(archiveId)).metadata);
}

function trackSeconds(length: string | number | undefined) {
  if (typeof length !== "string") return length ?? 0;
  return length.split(":").reduce((seconds, part) => seconds * 60 + Number(part), 0);
}

function catalogLicense(value: z.infer<typeof text>) {
  const links = [...new Set(toStrings(value).map(openAudioLicense))];
  return links.length === 1 ? links[0] : undefined;
}

export async function archiveTracks(archiveId: string): Promise<ArchiveTrack[]> {
  const { metadata, files } = await getArchiveMetadata(archiveId);
  const licenseUrl = catalogLicense(metadata.licenseurl);
  if (!licenseUrl) return [];

  const candidates = files
    .flatMap((entry): { original: string; digest?: string; track: ArchiveTrack }[] => {
      const parsed = fileSchema.safeParse(entry);
      if (!parsed.success) return [];
      const { name, size, title, private: isPrivate, length } = parsed.data;
      const mime = audioMime[name.split(".").at(-1)?.toLowerCase() ?? ""];
      if (
        !mime ||
        size > MAX_AUDIO_BYTES ||
        trackSeconds(length) > 900 ||
        (isPrivate && isPrivate !== "false") ||
        name === "." ||
        name === ".." ||
        /[\\/]/u.test(name) ||
        Array.from(name).some((character) => character.charCodeAt(0) < 32)
      )
        return [];
      return [
        {
          original: parsed.data.original ?? name,
          digest: parsed.data.md5,
          track: {
            archiveId,
            file: name,
            bytes: size,
            mime,
            licenseUrl,
            title: toStrings(title)[0] ?? name.replace(/\.[^.]+$/, ""),
            release: toStrings(metadata.title)[0] ?? archiveId,
            creator: toStrings(metadata.creator).join(", "),
            sourceUrl: `${endpoint}/details/${archiveId}`,
          },
        },
      ];
    })
    .sort((a, b) => Number(b.track.mime === "audio/mpeg") - Number(a.track.mime === "audio/mpeg"));
  const originals = new Set<string>();
  const digests = new Set<string>();
  return candidates
    .filter(({ original, digest }) => {
      if (originals.has(original) || (digest && digests.has(digest))) return false;
      originals.add(original);
      if (digest) digests.add(digest);
      return true;
    })
    .map(({ track }) => track)
    .sort((a, b) => a.file.localeCompare(b.file, undefined, { numeric: true }))
    .slice(0, 30);
}

export async function fetchArchiveAudio(
  track: ArchiveTrack,
  clientSignal?: AbortSignal
): Promise<Response> {
  let url = new URL(`/download/${track.archiveId}/${encodeURIComponent(track.file)}`, endpoint);
  const timeout = AbortSignal.timeout(20_000);
  const signal = clientSignal ? AbortSignal.any([clientSignal, timeout]) : timeout;
  for (let hops = 0; hops < 4; hops++) {
    if (
      url.protocol !== "https:" ||
      (url.hostname !== "archive.org" && !url.hostname.endsWith(".archive.org")) ||
      url.username ||
      url.password ||
      url.port
    )
      break;
    const response = await fetch(url, { redirect: "manual", cache: "no-store", signal });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      await response.body?.cancel();
      if (!location) break;
      url = new URL(location, url);
      continue;
    }
    const length = Number(response.headers.get("content-length"));
    const type = response.headers.get("content-type")?.split(";")[0]?.toLowerCase();
    if (
      !response.ok ||
      !response.body ||
      length > MAX_AUDIO_BYTES ||
      (type && !type.startsWith("audio/") && type !== "application/octet-stream")
    ) {
      await response.body?.cancel();
      break;
    }
    const limit = Math.min(MAX_AUDIO_BYTES, track.bytes + 16 * 1024);
    if (length > limit) {
      await response.body.cancel();
      break;
    }
    const buffer = new Uint8Array(limit);
    const reader = response.body.getReader();
    let offset = 0;
    try {
      for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
        if (offset + chunk.value.byteLength > limit) {
          await reader.cancel();
          throw new CatalogError(502, "The recording exceeds the audio analysis size limit.");
        }
        buffer.set(chunk.value, offset);
        offset += chunk.value.byteLength;
      }
    } finally {
      reader.releaseLock();
    }
    if (!offset) break;
    return new Response(buffer.buffer.slice(0, offset), {
      headers: {
        "Content-Type": track.mime,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }
  throw new CatalogError(502, "Internet Archive could not supply this audio file.");
}
