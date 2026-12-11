import { searchMusicBrainz, lookupMusicBrainz } from "@/lib/musicbrainz";
import { toCaseFoldedKey } from "@crypt/core";
import type { AssertionStatus, EvidenceType } from "@crypt/domain";
import { compareAudio } from "@crypt/ranking";
import {
  archiveTracks,
  platformRelationship,
  supportedPlatformRelationship,
  searchInternetArchive,
  type ArchiveTrack,
  type LiveResult,
} from "@crypt/source-adapters";
import { z } from "zod";
import {
  catalogNode,
  fromCatalog,
  realNode,
  type RealNode,
  type ResolvedCatalogSeed,
} from "./real-catalog";
import { platformSearches, platformSearchInput } from "./excavation-platforms";
import { digDiscogs, discogsTarget } from "./discogs-excavation";
import { configuredPlatformSearch } from "./platform-provider";
import { catalogAudioFeatures } from "./server-audio";

const trackSchema: z.ZodType<ArchiveTrack> = z.object({
  archiveId: z.string(),
  file: z.string(),
  title: z.string(),
  release: z.string(),
  creator: z.string(),
  bytes: z.number(),
  mime: z.string(),
  sourceUrl: z.string(),
  licenseUrl: z.string(),
});

const seedRelease = z.object({
  id: z.string(),
  name: z.string(),
  tags: z.array(z.string()),
  credits: z.array(z.string()),
  related: z.array(
    z.object({ id: z.string(), name: z.string(), kind: z.enum(["artist", "label"]) })
  ),
  source: z.enum(["MusicBrainz", "Internet Archive"]),
  kind: z.enum(["artist", "track", "release", "label"]),
  url: z.string(),
  date: z.string().optional(),
  platformLinks: z.array(platformRelationship).optional(),
});

export const researchTask = z.discriminatedUnion("type", [
  z.object({ type: z.literal("source-record"), item: seedRelease }),
  z.object({ type: z.literal("native-platform"), target: catalogNode, input: platformSearchInput }),
  z.object({ type: z.literal("platform-links"), target: catalogNode }),
  z.object({ type: z.literal("discogs-catalog"), target: catalogNode }),
  z.object({ type: z.literal("archive-crosslink"), item: seedRelease }),
  z.object({ type: z.literal("musicbrainz"), target: catalogNode }),
  z.object({
    type: z.literal("archive"),
    query: z.string(),
    via: z.enum(["credit", "tag", "licensed-tag"]),
    reference: trackSchema.optional(),
  }),
  z.object({ type: z.literal("compare-audio"), release: catalogNode, reference: trackSchema }),
]);

export type ResearchTask = z.infer<typeof researchTask>;

export type SimilarityBasis =
  "catalog" | "credits" | "label" | "tags" | "audio" | "platform" | "discogs";
interface ClaimSource {
  name: string;
  url: string;
  type: EvidenceType;
  quote: string;
}
export interface RealClaim {
  from: RealNode;
  to: RealNode;
  kind: string;
  basis: SimilarityBasis;
  status: AssertionStatus;
  confidence: number;
  score: number;
  source: ClaimSource;
  referenceSource?: ClaimSource;
}
interface ResearchResult {
  claims: RealClaim[];
  followups: ResearchTask[];
}

const genericTags = new Set([
  "netlabel",
  "netlabels",
  "netaudio",
  "music",
  "audio",
  "creative commons",
  "mp3",
  "flac",
  "album",
  "ep",
  "various artists",
]);
const key = (text: string) => toCaseFoldedKey(text.trim().replace(/\s+/gu, " "));
const usefulTags = (values: readonly string[]) =>
  [...new Set(values.map(key))].filter(
    (tag) => tag.length >= 4 && tag.length <= 65 && !genericTags.has(tag)
  );
const knownTags = (left: readonly string[], right: readonly string[]) => {
  const values = new Set(usefulTags(right));
  return usefulTags(left).filter((tag) => values.has(tag));
};

const genreTerms =
  /(?:^|[ -])(?:ambient|drone|dub|techno|house|tech|industrial|noise|experimental|electronic|jazz|folk|breakbeat|trance|punk|rock|metal|synth|bass|grime|garage|idm|lofi|field|hip hop|dnb)(?:$|[ -])/u;

function researchTags(tags: readonly string[], context: string[]) {
  const excluded = new Set(context.map(key));
  return usefulTags(tags)
    .filter((tag) => !excluded.has(tag) && /[\p{L}]/u.test(tag))
    .sort((left, right) => Number(genreTerms.test(right)) - Number(genreTerms.test(left)))
    .slice(0, 2);
}

function nativeSearchTasks(node: RealNode, record?: LiveResult): ResearchTask[] {
  const kinds = { Artist: "artist", Release: "release", Track: "track", Label: "label" } as const;
  const kind = kinds[node.kind];
  const sameKind = kind === record?.kind;
  return platformSearches({
    kind,
    name: node.name,
    catalogUrl: node.sourceUrl,
    credits: [...(record?.credits ?? [])],
    year: sameKind ? record.date?.match(/^\d{4}/u)?.[0] : undefined,
    relationships: sameKind ? (record.platformLinks ?? []) : [],
  }).map((input) => ({ type: "native-platform", target: node, input }));
}

export function initialRealTasks(seed: ResolvedCatalogSeed): ResearchTask[] {
  const { node, item, reference } = seed;
  const labels = researchTags(node.tags, [node.name, ...(item?.credits ?? [])]);
  const tasks: ResearchTask[] = [];
  if (item) tasks.push({ type: "source-record", item: seedRelease.parse(item) });
  if (node.ref.provider === "platform" && node.sourceName === "Discogs") {
    return [{ type: "discogs-catalog", target: node }];
  }
  if (item && configuredPlatformSearch().discogs) {
    const target = discogsTarget(item, node);
    if (
      target ||
      (node.ref.provider === "musicbrainz" &&
        item.kind !== "track" &&
        item.platformLinks === undefined)
    )
      tasks.push({ type: "discogs-catalog", target: target ?? node });
  }
  tasks.push(...nativeSearchTasks(node, item));
  if (node.kind === "Track" && item?.kind === "release") {
    tasks.push(
      ...nativeSearchTasks(fromCatalog(item), item).filter(
        (task) => task.type === "native-platform" && task.input.source === "discogs"
      )
    );
  }
  if (item?.source === "Internet Archive" && item.credits.length) {
    tasks.push({ type: "archive-crosslink", item: seedRelease.parse(item) });
  }
  const ref = node.ref;
  if (ref.provider === "musicbrainz" && ref.kind !== "release")
    tasks.push({ type: "musicbrainz", target: node });
  if (ref.provider === "musicbrainz" && item && item.platformLinks === undefined) {
    tasks.push({ type: "platform-links", target: node });
  }
  if (ref.provider === "archive-credit")
    tasks.push({ type: "archive", query: ref.name, via: "credit" });
  const credit =
    ref.provider === "musicbrainz" && ref.kind === "artist" ? node.name : item?.credits[0];
  if (credit && key(credit) !== "various artists")
    tasks.push({ type: "archive", query: credit.slice(0, 120), via: "credit", reference });
  for (const tag of labels) {
    tasks.push({ type: "archive", query: tag, via: "tag", reference });
    if (reference) tasks.push({ type: "archive", query: tag, via: "licensed-tag", reference });
  }
  return tasks;
}

function catalogClaim(
  from: RealNode,
  to: RealNode,
  kind: string,
  root: RealNode,
  quote: string
): RealClaim {
  return {
    from,
    to,
    kind,
    basis: "catalog",
    status: "verified",
    confidence: 96,
    score: 70,
    source: {
      name: root.sourceName,
      url: root.sourceUrl,
      type: root.ref.provider === "musicbrainz" ? "direct" : "archived",
      quote,
    },
  };
}

export function platformClaims(record: LiveResult, node: RealNode): RealClaim[] {
  if (record.source !== "MusicBrainz" || node.ref.provider !== "musicbrainz") return [];
  return (record.platformLinks ?? []).flatMap((stored): RealClaim[] => {
    const link = supportedPlatformRelationship(record.kind, stored.url, stored.relation);
    if (!link) return [];
    const soundCloudHandle =
      link.platform === "SoundCloud" && link.pageKind === "profile"
        ? ` · @${new URL(link.url).pathname.slice(1)}`
        : "";
    const target = realNode(
      { provider: "platform", kind: record.kind, url: link.url },
      `${node.name} · ${link.platform}${soundCloudHandle}`
    );
    const subject =
      link.pageKind === "master" ? " This Discogs master groups different editions." : "";
    return [
      {
        from: node,
        to: target,
        kind: "PLATFORM_LISTING",
        basis: "platform",
        status: "verified",
        confidence: 94,
        score: 70,
        source: {
          name: "MusicBrainz URL relationship",
          url: `${node.sourceUrl}/relationships`,
          type: "direct",
          quote: `MusicBrainz records an active “${link.relation}” link from “${node.name}” to ${link.platform}.${subject}`,
        },
        referenceSource: {
          name: `${link.platform} destination`,
          url: link.url,
          type: "indexed",
          quote: `Destination recorded in MusicBrainz: ${link.url}`,
        },
      },
    ];
  });
}

function possibleSameRelease(original: LiveResult, proposed: LiveResult) {
  const credited = original.credits.map(key).filter((name) => name && name !== "various artists");
  if (!proposed.credits.some((name) => credited.includes(key(name)))) return false;
  const title = key(original.name.replace(/^\[[^\]]+\]\s*/u, ""));
  const plain = credited.reduce(
    (value, artist) => (value.startsWith(`${artist} - `) ? value.slice(artist.length + 3) : value),
    title
  );
  if (key(proposed.name) !== title && key(proposed.name) !== plain) return false;
  const year = (value?: string) => value?.match(/^\d{4}/)?.[0];
  return (
    !year(original.date) || !year(proposed.date) || year(original.date) === year(proposed.date)
  );
}

function linkedPeople(
  record: LiveResult,
  node: RealNode
): { claim: RealClaim; linked: RealNode }[] {
  const labelActions = record.related.flatMap((related) => {
    if (related.id === record.id) return [];
    const linked = realNode(
      { provider: "musicbrainz", kind: related.kind, id: related.id },
      related.name
    );
    const byLabel = related.kind === "label";
    return [
      {
        linked,
        claim: catalogClaim(
          node,
          linked,
          byLabel ? "RELEASED_ON" : "CREDITED_TO",
          node,
          byLabel
            ? `MusicBrainz lists ${linked.name} as a label on ${node.name}.`
            : `MusicBrainz credits ${linked.name} on ${node.name}.`
        ),
      },
    ];
  });

  if (record.source === "MusicBrainz") return labelActions;
  return record.credits.slice(0, 3).flatMap((name) => {
    const trimmed = name.trim().slice(0, 120);
    if (!trimmed || key(trimmed) === "various artists") return [];
    const linked = realNode({ provider: "archive-credit", name: trimmed }, trimmed);
    return [
      {
        linked,
        claim: catalogClaim(
          node,
          linked,
          "ARCHIVE_CREATOR_CREDIT",
          node,
          `Internet Archive lists “${trimmed}” in the creator field of “${node.name}”. This is the item’s credit text.`
        ),
      },
    ];
  });
}

function expandable(people: RealNode[], seed: RealNode) {
  const unique = new Map(
    people.filter((person) => person.id !== seed.id).map((person) => [person.id, person])
  );
  const nodes = [...unique.values()];
  return [
    ...nodes.filter(({ kind }) => kind === "Label").slice(0, 2),
    ...nodes.filter(({ kind }) => kind === "Artist").slice(0, 1),
  ]
    .filter((node) => node.ref.provider === "musicbrainz")
    .map((target): ResearchTask => ({ type: "musicbrainz", target }));
}

export async function executeRealTask(
  task: Exclude<ResearchTask, { type: "native-platform" }>,
  seed: RealNode,
  signal: AbortSignal
): Promise<ResearchResult> {
  switch (task.type) {
    case "source-record": {
      const item = task.item;
      const node = fromCatalog(item);
      const people = linkedPeople(item, node);
      const claims = [...people.map(({ claim }) => claim), ...platformClaims(item, node)];
      if (node.id !== seed.id) {
        claims.unshift(
          catalogClaim(
            seed,
            node,
            "APPEARS_ON",
            node,
            `The Archive file “${seed.name}” is listed on “${node.name}”.`
          )
        );
      }
      const followups =
        item.kind === "release" || item.kind === "track"
          ? expandable(
              people.map(({ linked }) => linked),
              seed
            )
          : [];
      return { claims, followups };
    }

    case "discogs-catalog": {
      const { target } = task;
      if (target.ref.provider !== "musicbrainz")
        return { claims: await digDiscogs(target, signal), followups: [] };
      const record = await lookupMusicBrainz(target.ref.kind, target.ref.id);
      const platform = discogsTarget(record, target);
      const claims = platformClaims(record, target);
      if (platform) claims.push(...(await digDiscogs(platform, signal)));
      return { claims, followups: [] };
    }

    case "platform-links": {
      const { target } = task;
      if (target.ref.provider !== "musicbrainz") return { claims: [], followups: [] };
      const record = await lookupMusicBrainz(target.ref.kind, target.ref.id);
      return { claims: platformClaims(record, target), followups: [] };
    }

    case "archive-crosslink": {
      const from = fromCatalog(task.item);
      const credit = task.item.credits.find((name) => key(name) !== "various artists");
      if (!credit) return { claims: [], followups: [] };
      const results = await searchMusicBrainz({
        query: credit.slice(0, 120),
        kind: "release",
        retry: true,
      });
      const matched = results
        .filter((release) => possibleSameRelease(task.item, release))
        .slice(0, 2);
      const claims: RealClaim[] = matched.map((record) => {
        const to = fromCatalog(record);
        const commonCredit =
          task.item.credits.find((name) =>
            record.credits.some((candidate) => key(name) === key(candidate))
          ) ?? credit;
        return {
          from,
          to,
          kind: "POSSIBLE_RELEASE_MATCH",
          basis: "platform",
          status: "probable",
          confidence: 74,
          score: 70,
          source: {
            name: "MusicBrainz release record",
            url: to.sourceUrl,
            type: "inferred",
            quote: `“${to.name}” matches the normalized Archive release title and the credit “${commonCredit}”. This is a possible match. Edition details may differ.`,
          },
          referenceSource: {
            name: "Internet Archive catalog record",
            url: from.sourceUrl,
            type: "archived",
            quote: `The Archive lists “${from.name}” with credit “${commonCredit}”.`,
          },
        };
      });
      return {
        claims,
        followups: claims.map(({ to }, index): ResearchTask => ({
          type:
            index === 0 && configuredPlatformSearch().discogs
              ? "discogs-catalog"
              : "platform-links",
          target: to,
        })),
      };
    }

    case "musicbrainz": {
      const { target } = task;
      if (target.ref.provider !== "musicbrainz" || target.ref.kind === "release")
        return { claims: [], followups: [] };
      const kind = target.ref.kind;
      const results = await searchMusicBrainz({
        query: target.name,
        kind: "release",
        retry: true,
        related: { id: target.ref.id, kind, name: target.name },
      });
      const claims: RealClaim[] = [];
      const people: RealNode[] = [];
      const releases = new Map<string, LiveResult>();
      for (const listing of results.slice(0, target.id === seed.id ? 8 : 4)) {
        const release = fromCatalog(listing);
        if (release.id === seed.id) continue;
        if (!releases.has(key(release.name))) releases.set(key(release.name), listing);
        const verb =
          kind === "track"
            ? "appears on"
            : kind === "label"
              ? "is listed as a label on"
              : "is credited on";
        const type =
          kind === "track" ? "APPEARS_ON" : kind === "label" ? "LABEL_CATALOG" : "CREDITED_ON";
        claims.push(
          catalogClaim(
            target,
            release,
            type,
            release,
            `MusicBrainz lists “${target.name}” ${verb} “${release.name}”.`
          )
        );
        for (const { linked, claim } of linkedPeople(listing, release)) {
          if (linked.id === target.id) continue;
          people.push(linked);
          claims.push(claim);
        }
        if (target.id !== seed.id) {
          const byLabel = kind === "label";
          claims.push({
            from: seed,
            to: release,
            kind: byLabel ? "SHARED_LABEL_DISCOVERY" : "CONNECTED_ARTIST_DISCOVERY",
            basis: byLabel ? "label" : "credits",
            status: "similarity",
            confidence: 87,
            score: byLabel ? 76 : 71,
            source: {
              name: release.sourceName,
              url: release.sourceUrl,
              type: "inferred",
              quote: `The excavation reached “${release.name}” through ${byLabel ? "the label" : "the credited artist"} “${target.name}”. The graph includes the underlying catalog connections.`,
            },
          });
        }
      }
      return {
        claims,
        followups:
          target.id === seed.id
            ? [
                ...[...releases.values()].slice(0, 2).map((entry, index): ResearchTask => ({
                  type:
                    kind === "track" && index === 0 && configuredPlatformSearch().discogs
                      ? "discogs-catalog"
                      : "platform-links",
                  target: fromCatalog(entry),
                })),
                ...[...releases.values()]
                  .slice(0, 2)
                  .flatMap((entry) => nativeSearchTasks(fromCatalog(entry), entry)),
                ...expandable(people, seed),
              ]
            : [],
      };
    }

    case "archive": {
      const { query, via, reference } = task;
      const listings = await searchInternetArchive(query, via === "credit", via === "licensed-tag");
      const claims: RealClaim[] = [];
      const followups: ResearchTask[] = [];
      const observedSeed = seed.ref.provider === "archive" ? seed.ref.item : reference?.archiveId;
      for (const listing of listings) {
        if (
          listing.id === observedSeed ||
          (reference && key(listing.name) === key(reference.release))
        )
          continue;
        const candidate = fromCatalog(listing);
        if (candidate.id === seed.id) continue;
        const credit = via === "credit" && listing.credits.some((name) => key(name) === key(query));
        const matches = knownTags(
          [...seed.tags, ...(via !== "credit" ? [query] : [])],
          listing.tags
        );
        if (!credit && !matches.length) continue;

        const sameArchiveCredit = seed.ref.provider === "archive-credit" && credit;
        const claim: RealClaim = {
          from: seed,
          to: candidate,
          kind: sameArchiveCredit
            ? "CATALOG_CREDIT"
            : credit
              ? "MATCHING_CREATOR_CREDIT"
              : "SHARED_ARCHIVE_TAGS",
          basis: credit ? "credits" : "tags",
          status: sameArchiveCredit ? "verified" : credit ? "hypothesis" : "similarity",
          confidence: sameArchiveCredit ? 94 : credit ? 65 : 82,
          score: credit ? 68 : Math.min(82, 52 + matches.length * 9),
          source: {
            name: candidate.sourceName,
            url: candidate.sourceUrl,
            type: sameArchiveCredit ? "archived" : "inferred",
            quote: credit
              ? `Internet Archive credits “${query}” on “${candidate.name}”. A matching credit is a research lead.`
              : `“${candidate.name}” shares these Internet Archive catalog tags with the search: ${matches.join(", ")}.`,
          },
        };
        claims.push(claim);
        for (const { claim: related } of linkedPeople(listing, candidate)) {
          if (related.to.id !== seed.id) claims.push(related);
        }
        if (reference && listing.licenseUrl && followups.length < 2)
          followups.push({ type: "compare-audio", release: candidate, reference });
        if (claims.filter(({ from }) => from.id === seed.id).length >= 4) break;
      }
      return { claims, followups };
    }

    case "compare-audio": {
      const { release, reference } = task;
      if (release.ref.provider !== "archive") return { claims: [], followups: [] };
      const track = (await archiveTracks(release.ref.item))[0];
      if (!track) return { claims: [], followups: [] };
      const referenceTrack = (await archiveTracks(reference.archiveId)).find(
        ({ file }) => file === reference.file
      );
      if (!referenceTrack) return { claims: [], followups: [] };
      const base = await catalogAudioFeatures(referenceTrack, signal);
      const candidate = await catalogAudioFeatures(track, signal);
      const score = compareAudio(base, candidate).score;
      const candidateTrack = realNode(
        { provider: "archive", item: track.archiveId, file: track.file },
        track.title,
        release.tags
      );
      const tempos = [base.tempo, candidate.tempo].map((bpm) =>
        bpm ? `${bpm} BPM` : "no stable pulse"
      );
      const quote = `Crypt compared the first ${base.seconds}s of “${reference.title}” and ${candidate.seconds}s of “${track.title}”. Audio similarity is ${score}/100; estimated tempos are ${tempos[0]} and ${tempos[1]}. Candidate license: ${track.licenseUrl}`;
      return {
        claims: [
          catalogClaim(
            candidateTrack,
            release,
            "APPEARS_ON",
            release,
            `Internet Archive lists the audio file “${track.file}” on “${release.name}”.`
          ),
          {
            from: seed,
            to: release,
            kind: "SOUND_MATCH",
            basis: "audio",
            status: "similarity",
            confidence: 86,
            score,
            referenceSource: {
              name: "Internet Archive reference recording",
              url: referenceTrack.sourceUrl,
              type: "archived",
              quote: `Reference file “${referenceTrack.file}” from “${referenceTrack.release}”. License: ${referenceTrack.licenseUrl}`,
            },
            source: { name: "Crypt audio analysis", url: track.sourceUrl, type: "inferred", quote },
          },
        ],
        followups: [],
      };
    }
  }
}
