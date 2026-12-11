import { afterEach, describe, expect, it, vi } from "vitest";
import { classifyPlatformUrl, supportedPlatformRelationship } from "../platform-links.js";
import { lookupMusicBrainz, lookupMusicBrainzPlatform } from "../musicbrainz.js";

afterEach(() => vi.unstubAllGlobals());

describe("platform evidence", () => {
  it("keeps canonical platform permalinks and rejects lookalikes, private links and service pages", () => {
    expect(classifyPlatformUrl("http://discogs.com/fr/release/123-Something?x=1#part")).toEqual({
      platform: "Discogs",
      url: "https://www.discogs.com/release/123",
      pageKind: "release",
    });
    expect(
      classifyPlatformUrl("https://artist.bandcamp.com/album/hidden-ep?utm_source=other")?.url
    ).toBe("https://artist.bandcamp.com/album/hidden-ep");
    expect(classifyPlatformUrl("https://soundcloud.com/uploader/sets/mixes")?.pageKind).toBe(
      "release"
    );
    for (const url of [
      "https://artist.bandcamp.com.example.org/album/name",
      "https://www.discogs.com@other.example/release/123",
      "https://soundcloud.com/uploader/track/s-private",
      "https://soundcloud.com/discover",
      "https://soundcloud.com/uploader/likes",
    ])
      expect(classifyPlatformUrl(url)).toBeUndefined();
  });

  it("keeps a release listing distinct from the artist's profile", () => {
    expect(
      supportedPlatformRelationship(
        "release",
        "https://artist.bandcamp.com/",
        "purchase for download"
      )
    ).toBeUndefined();
    expect(
      supportedPlatformRelationship("artist", "https://soundcloud.com/artist", "social network")
    ).toBeUndefined();
    expect(
      supportedPlatformRelationship("artist", "https://soundcloud.com/artist", "soundcloud")
        ?.relation
    ).toBe("soundcloud");
    expect(
      supportedPlatformRelationship("release", "https://discogs.com/master/90210", "discogs")
        ?.pageKind
    ).toBe("master");
  });

  it("parses active catalog links and drops ended links and unrelated hosts", async () => {
    const id = "6a3617eb-4f38-4c50-99d5-a4be3fe21e25";
    const fetcher = vi.fn(async () =>
      Response.json({
        id,
        name: "Trace artist",
        relations: [
          { type: "bandcamp", url: { resource: "https://traceartist.bandcamp.com/" } },
          { type: "soundcloud", url: { resource: "https://soundcloud.com/traceartist" } },
          { type: "discogs", url: { resource: "https://www.discogs.com/artist/543-T" } },
          {
            type: "soundcloud",
            ended: true,
            url: { resource: "https://soundcloud.com/oldartist" },
          },
        ],
      })
    );
    vi.stubGlobal("fetch", fetcher);
    const result = await lookupMusicBrainz("artist", id);
    expect(result.platformLinks?.map(({ platform }) => platform)).toEqual([
      "Bandcamp",
      "SoundCloud",
      "Discogs",
    ]);
  });

  it("resolves exact platform URLs into canonical records without a fuzzy join", async () => {
    const fetcher = vi.fn(async (_url: URL) =>
      Response.json({
        urls: [
          {
            resource: "https://www.discogs.com/artist/9008",
            relations: [
              {
                type: "discogs",
                artist: { id: "015d58e4-b471-4e3a-a9cd-3c823d8eb1f2", name: "An exact match" },
              },
              {
                type: "discogs",
                ended: true,
                artist: { id: "99663c60-7b1f-4600-aa7f-1eaab5c18ff0", name: "Outdated link" },
              },
            ],
          },
          {
            resource: "https://www.discogs.com/artist/999",
            relations: [
              {
                type: "discogs",
                artist: { id: "51b87dc3-fd70-43f3-8deb-98cab1965da4", name: "Same-looking artist" },
              },
            ],
          },
        ],
      })
    );
    vi.stubGlobal("fetch", fetcher);
    const matches = await lookupMusicBrainzPlatform("https://discogs.com/artist/9008-Someone");
    expect(fetcher.mock.calls[0]![0].hostname).toBe("musicbrainz.org");
    expect(matches.map(({ name }) => name)).toEqual(["An exact match"]);
    expect(matches[0]?.platformLinks?.[0]?.url).toBe("https://www.discogs.com/artist/9008");
  });
});
