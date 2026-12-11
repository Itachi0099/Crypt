// @vitest-environment node

import { expect, it, vi } from "vitest";
import { digDiscogs, rankedDiscogsReleases } from "../lib/discogs-excavation";
import { realNode } from "../lib/real-catalog";
import {
  discogsArtistNames,
  listDiscogsReleases,
  lookupDiscogsEdition,
} from "../lib/platform-provider";

vi.mock("../lib/platform-provider", () => ({
  configuredPlatformSearch: () => ({ discogs: true }),
  discogsArtistNames: vi.fn(),
  listDiscogsReleases: vi.fn(),
  lookupDiscogsEdition: vi.fn(),
  discogsMasterEdition: vi.fn(),
}));

it("ranks small-label EPs and groups duplicate editions without using marketplace data", () => {
  const rows = [
    { id: 1, title: "Sample EP", artist: "Artist", format: "Vinyl, EP, Promo" },
    { id: 2, title: "Long Player", artist: "Artist", format: "Vinyl, Album" },
    { id: 3, title: "Sample EP", artist: "Artist", format: "Vinyl, EP" },
    { id: 4, title: "Sample EP", artist: "Artist", format: "Vinyl, EP" },
    { id: 5, title: "Mix", artist: "Various", format: "CD, Comp" },
  ];
  expect(
    rankedDiscogsReleases(rows, { size: 26 }).map(({ row, score }) => [row.id, score])
  ).toEqual([
    [3, 86],
    [2, 79],
  ]);
});

it("follows a release's labels to other artists and attaches both source records", async () => {
  vi.mocked(lookupDiscogsEdition).mockResolvedValue({
    title: "Seed",
    labels: [{ id: 88, name: "Example Label" }],
    artists: [{ id: 7, name: "Seed Artist" }],
  });
  vi.mocked(listDiscogsReleases).mockResolvedValue({
    size: 26,
    releases: [
      { id: 5, title: "Seed", artist: "Seed Artist" },
      { id: 6, title: "Another Seed Release", artist: "Seed Artist (2)" },
      { id: 7, title: "Related EP", artist: "New Artist", format: "EP" },
    ],
  });
  const node = realNode(
    { provider: "platform", kind: "release", url: "https://www.discogs.com/release/5" },
    "Seed"
  );
  const claims = await digDiscogs(node, new AbortController().signal);
  expect(listDiscogsReleases).toHaveBeenCalledWith("label", 88);
  expect(claims).toMatchObject([
    {
      kind: "DISCOGS_RELEASE_LABEL",
      to: { name: "Example Label" },
      source: { url: node.sourceUrl },
    },
    {
      kind: "DISCOGS_LABEL_RELEASE",
      basis: "discogs",
      status: "verified",
      score: 86,
      to: { name: "Related EP" },
      source: { url: "https://www.discogs.com/label/88#releases" },
      referenceSource: { url: node.sourceUrl },
    },
  ]);
});

it("uses the artist's early main releases to find imprints and filters known aliases", async () => {
  vi.mocked(discogsArtistNames).mockResolvedValue(["Seed Alias"]);
  vi.mocked(listDiscogsReleases).mockImplementation(async (kind) =>
    kind === "artist"
      ? {
          size: 2,
          releases: [
            { id: 90, title: "Early Release" },
            { id: 80, title: "Next Release" },
          ],
        }
      : {
          size: 10,
          releases: [
            { id: 9, title: "Alias EP", artist: "Seed Alias" },
            { id: 10, title: "Other EP", artist: "Other Artist" },
          ],
        }
  );
  vi.mocked(lookupDiscogsEdition).mockResolvedValue({
    title: "Early Release",
    labels: [{ id: 11, name: "Small Imprint" }],
    artists: [],
  });
  const seed = realNode(
    { provider: "platform", kind: "artist", url: "https://www.discogs.com/artist/1" },
    "Seed Artist"
  );
  const claims = await digDiscogs(seed, new AbortController().signal);
  expect(
    claims.filter(({ kind }) => kind === "DISCOGS_LABEL_RELEASE").map(({ to }) => to.name)
  ).toEqual(["Other EP"]);
  expect(claims.find(({ kind }) => kind === "DISCOGS_LABEL_RELEASE")?.referenceSource?.url).toBe(
    "https://www.discogs.com/release/90"
  );
});
