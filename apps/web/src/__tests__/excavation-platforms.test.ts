// @vitest-environment node

import { classifyPlatformUrl, supportedPlatformRelationship } from "@crypt/source-adapters";
import { afterEach, expect, it, vi } from "vitest";
import {
  liveExcavationMatches,
  matchPlatformSearch,
  type PlatformSearchInput,
} from "../lib/excavation-platforms";
import { realNode } from "../lib/real-catalog";
import { initialRealTasks } from "../lib/real-research";

const artist: PlatformSearchInput = {
  source: "discogs",
  kind: "artist",
  name: "Circuits",
  credits: [],
  catalogUrl: "https://musicbrainz.org/artist/59a7f22e-a012-4f63-bd2c-1f1d44afb071",
  relationships: [
    supportedPlatformRelationship("artist", "https://www.discogs.com/artist/123", "discogs")!,
  ],
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("schedules both credentialed providers for a live artist seed", () => {
  vi.stubEnv("CRYPT_DISCOGS_TOKEN", "fake-token");
  vi.stubEnv("CRYPT_SOUNDCLOUD_CLIENT_ID", "fake-id");
  vi.stubEnv("CRYPT_SOUNDCLOUD_CLIENT_SECRET", "fake-secret");
  const node = realNode(
    { provider: "musicbrainz", kind: "artist", id: artist.catalogUrl.split("/").at(-1)! },
    artist.name
  );
  const tasks = initialRealTasks({ node });
  expect(
    tasks.flatMap((task) => (task.type === "native-platform" ? [task.input.source] : []))
  ).toEqual(["discogs", "soundcloud"]);
});

it("keeps same-name artists separate and prioritizes a catalog URL independently verified by MusicBrainz", () => {
  const falsePositive = {
    title: "Circuits (2)",
    destination: classifyPlatformUrl("https://www.discogs.com/artist/456")!,
  };
  const linked = {
    title: "Circuits (3)",
    destination: classifyPlatformUrl("https://www.discogs.com/artist/123-Abc")!,
  };
  const unrelated = {
    title: "Circuitous",
    destination: classifyPlatformUrl("https://www.discogs.com/artist/789")!,
  };
  expect(matchPlatformSearch(artist, [falsePositive, linked, unrelated, linked])).toEqual([
    { ...linked, basis: "catalog-link" },
    { ...falsePositive, basis: "name" },
  ]);
});

it("requires matching credited artist and title and rejects a conflicting year", () => {
  const input = {
    ...artist,
    kind: "release" as const,
    name: "Quiet Storm",
    credits: ["Producer"],
    year: "2001",
    relationships: [],
  };
  const hit = {
    title: "Producer - Quiet Storm",
    year: "2001",
    destination: classifyPlatformUrl("https://www.discogs.com/release/123")!,
  };
  expect(matchPlatformSearch(input, [hit])).toEqual([
    { ...hit, basis: "title-and-credit", creditMatch: "Producer", yearMatch: "2001" },
  ]);
  expect(
    matchPlatformSearch(input, [
      { ...hit, year: "2010" },
      { ...hit, title: "Other - Quiet Storm" },
    ])
  ).toEqual([]);
});

it("labels SoundCloud uploader evidence separately from artist credits", () => {
  const input = {
    ...artist,
    source: "soundcloud" as const,
    kind: "track" as const,
    name: "Star",
    credits: ["Frost"],
    relationships: [],
  };
  const hit = {
    title: "Star",
    uploader: "Frost",
    destination: classifyPlatformUrl("https://soundcloud.com/frost/star")!,
  };
  expect(matchPlatformSearch(input, [hit])[0]?.basis).toBe("title-and-uploader");
  expect(matchPlatformSearch(input, [{ ...hit, credit: "Other" }])).toEqual([]);
});

it("shares the authorized search between a worker and graph request and keeps secrets in headers", async () => {
  vi.stubEnv("CRYPT_DISCOGS_TOKEN", "fake-token");
  const fetcher = vi.fn(async () =>
    Response.json({
      results: [{ title: "Circuits", uri: "/artist/123-Circuits" }],
    })
  );
  vi.stubGlobal("fetch", fetcher);
  const worker = liveExcavationMatches("excavation-unit-test", artist);
  expect(liveExcavationMatches("excavation-unit-test", artist)).toBe(worker);
  await expect(worker).resolves.toMatchObject([{ title: "Circuits", basis: "catalog-link" }]);
  expect(fetcher).toHaveBeenCalledTimes(1);
});
