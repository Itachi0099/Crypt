// @vitest-environment node

import type { ArchiveTrack, LiveResult } from "@crypt/source-adapters";
import { describe, expect, it, vi } from "vitest";
import { fromCatalog, realNode } from "../lib/real-catalog";
import { executeRealTask, initialRealTasks } from "../lib/real-research";

const { searchArchive, archiveTracks, analyze } = vi.hoisted(() => ({
  searchArchive: vi.fn(),
  archiveTracks: vi.fn(),
  analyze: vi.fn(),
}));

vi.mock("@crypt/source-adapters", async (original) => ({
  ...(await original<typeof import("@crypt/source-adapters")>()),
  searchInternetArchive: searchArchive,
  archiveTracks,
}));
vi.mock("../lib/server-audio", () => ({ catalogAudioFeatures: analyze }));

function item(id: string, name: string, tags: string[]): LiveResult {
  return {
    id,
    name,
    tags,
    source: "Internet Archive",
    kind: "release",
    credits: ["Fixture producer"],
    url: `https://archive.org/details/${id}`,
    related: [],
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
  };
}

const reference: ArchiveTrack = {
  archiveId: "seed-item",
  file: "reference.mp3",
  title: "Reference",
  release: "Original EP",
  creator: "Fixture producer",
  bytes: 1000,
  mime: "audio/mpeg",
  sourceUrl: "https://archive.org/details/seed-item",
  licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
};

describe("live research", () => {
  const original = item(reference.archiveId, reference.release, [
    "Fixture producer",
    "Archive",
    "dub techno",
    "ambient",
  ]);
  const seed = realNode(
    { provider: "archive", item: reference.archiveId, file: reference.file },
    reference.title,
    original.tags
  );

  it("plans bounded genre, source and audio searches for an Archive track", () => {
    expect(initialRealTasks({ node: seed, item: original, reference })).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: "source-record" }),
        expect.objectContaining({ type: "archive", via: "licensed-tag", query: "dub techno" }),
        expect.objectContaining({ type: "archive", via: "licensed-tag", query: "ambient" }),
      ])
    );
  });

  it("excludes the reference edition and only labels actual tag overlap as a lead", async () => {
    searchArchive.mockResolvedValueOnce([
      original,
      item("mirror", "Original EP", ["dub techno"]),
      item("noise", "Unrelated EP", ["noise"]),
      item("candidate", "Related EP", ["dub techno"]),
    ]);
    const result = await executeRealTask(
      { type: "archive", query: "dub techno", via: "licensed-tag", reference },
      seed,
      new AbortController().signal
    );
    expect(result.claims.filter(({ from }) => from.id === seed.id)).toEqual([
      expect.objectContaining({
        basis: "tags",
        status: "similarity",
        source: expect.objectContaining({ url: "https://archive.org/details/candidate" }),
      }),
    ]);
    expect(result.followups).toHaveLength(1);
  });

  it("records measured similarity with the source and license", async () => {
    const candidate = {
      ...reference,
      archiveId: "candidate",
      title: "Second track",
      sourceUrl: "https://archive.org/details/candidate",
    };
    archiveTracks.mockResolvedValueOnce([candidate]).mockResolvedValueOnce([reference]);
    analyze.mockResolvedValue({
      seconds: 45,
      tempo: 120,
      tempoConfidence: 0.8,
      centroidHz: 455,
      bandEnergy: [0.55, 0.3, 0.15],
      pitchClasses: [0.2, 0.8],
    });
    const release = fromCatalog(item("candidate", "Related EP", ["dub techno"]));
    const result = await executeRealTask(
      { type: "compare-audio", release, reference },
      seed,
      new AbortController().signal
    );
    expect(result.claims).toContainEqual(
      expect.objectContaining({
        kind: "SOUND_MATCH",
        basis: "audio",
        status: "similarity",
        score: 100,
        from: seed,
        to: release,
        source: expect.objectContaining({ type: "inferred", url: candidate.sourceUrl }),
      })
    );
  });
});

describe("cross-platform findings", () => {
  it("keeps an explicit platform link and its two source URLs in graph evidence", async () => {
    const id = "a74b1b7f-71a5-4011-9441-d0b5e4122711";
    const artist: LiveResult = {
      id,
      kind: "artist",
      name: "Catalog artist",
      source: "MusicBrainz",
      url: `https://musicbrainz.org/artist/${id}`,
      credits: [],
      related: [],
      tags: [],
      platformLinks: [
        {
          platform: "Bandcamp",
          url: "https://catalogartist.bandcamp.com/",
          pageKind: "profile",
          relation: "bandcamp",
        },
        {
          platform: "SoundCloud",
          url: "https://soundcloud.com/catalogartist",
          pageKind: "profile",
          relation: "soundcloud",
        },
        {
          platform: "Discogs",
          url: "https://www.discogs.com/artist/1122",
          pageKind: "profile",
          relation: "discogs",
        },
      ],
    };
    const result = await executeRealTask(
      { type: "source-record", item: { ...artist, credits: [], tags: [], related: [] } },
      fromCatalog(artist),
      new AbortController().signal
    );
    expect(result.claims.map(({ to }) => to.sourceName)).toEqual([
      "Bandcamp",
      "SoundCloud",
      "Discogs",
    ]);
    expect(result.claims[0]).toMatchObject({
      status: "verified",
      kind: "PLATFORM_LISTING",
      source: { name: "MusicBrainz URL relationship", url: `${artist.url}/relationships` },
      referenceSource: { url: "https://catalogartist.bandcamp.com/" },
    });
  });
});
