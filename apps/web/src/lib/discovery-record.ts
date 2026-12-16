import { z } from "zod";

const archivePage = /^https:\/\/archive\.org\/details\/([a-zA-Z0-9_][a-zA-Z0-9_.-]{0,119})\/?$/u;
const musicBrainzPage =
  /^https:\/\/musicbrainz\.org\/(artist|label|release|recording)\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/u;
const catalogUrl = z
  .string()
  .max(220)
  .refine((url) => archivePage.test(url) || musicBrainzPage.test(url));

export const discoveryRecord = z.object({
  url: catalogUrl,
  name: z.string().trim().min(1).max(600),
  why: z.string().trim().min(1).max(1500),
  basis: z.enum([
    "Label credit",
    "Artist credit",
    "Possible artist match",
    "Shared Archive credit",
    "Shared Archive tag",
  ]),
  evidence: z.object({
    url: catalogUrl,
    name: z.string().trim().min(1).max(600),
  }),
});
export type DiscoveryRecord = z.infer<typeof discoveryRecord>;

export function archiveEmbedUrl(sourceUrl: string) {
  const item = archivePage.exec(sourceUrl)?.[1];
  return item ? `https://archive.org/embed/${item}` : undefined;
}

export function musicBrainzListeningRecord(sourceUrl: string) {
  const match = musicBrainzPage.exec(sourceUrl);
  if (!match?.[2]) return undefined;
  const [, type, id] = match;
  if (type === "artist") return { kind: "artist" as const, id };
  if (type === "release") return { kind: "release" as const, id };
  if (type === "recording") return { kind: "track" as const, id };
}
