import { afterEach, describe, expect, it, vi } from "vitest";
import {
  archiveTracks,
  fetchArchiveAudio,
  openAudioLicense,
  searchInternetArchive,
} from "../internet-archive.js";
import { quoteSearch } from "../live-http.js";
import { searchMusicBrainz } from "../musicbrainz.js";

afterEach(() => vi.unstubAllGlobals());

describe("catalog provenance", () => {
  it("treats quotes and backslashes in searches as literal input", () => {
    expect(quoteSearch('dub" OR creator:"other\\test')).toBe(
      '"dub\\" OR creator:\\"other\\\\test"'
    );
  });

  it("keeps separate MusicBrainz artist IDs and follows release credits", async () => {
    const artist = { id: "a74b1b7f-71a5-4011-9441-d0b5e4122711", name: "Catalog artist" };
    const label = { id: "e0a1f8e1-8ca7-4695-92d9-46c3bcae02cc", name: "Independent label" };
    const fetcher = vi.fn(async (_url: URL) =>
      Response.json({
        releases: [
          {
            id: "19fb2538-e1f9-4a62-a185-db1dd370556b",
            title: "Sourced EP",
            "artist-credit": [{ artist }],
            "label-info": [{ label }],
          },
        ],
      })
    );
    vi.stubGlobal("fetch", fetcher);
    const results = await searchMusicBrainz({
      query: artist.name,
      kind: "release",
      related: { ...artist, kind: "artist" },
    });
    expect(results[0]).toMatchObject({
      name: "Sourced EP",
      source: "MusicBrainz",
      credits: [artist.name],
      related: [
        { ...artist, kind: "artist" },
        { ...label, kind: "label" },
      ],
    });
    expect(String(fetcher.mock.calls[0]![0])).toContain(`artist=${artist.id}`);
  });

  it("searches netlabels and reports license eligibility independently from metadata", async () => {
    const fetcher = vi.fn(async (_url: URL) =>
      Response.json({
        response: {
          docs: [
            {
              identifier: "archive-licensed",
              title: "Licensed Tape",
              creator: "Archivist",
              licenseurl: "http://creativecommons.org/licenses/by/3.0/",
            },
            {
              identifier: "archive-restricted",
              title: "Other Tape",
              licenseurl: "https://creativecommons.org/licenses/by-nc-nd/3.0/",
            },
          ],
        },
      })
    );
    vi.stubGlobal("fetch", fetcher);
    const results = await searchInternetArchive("fixture spiral pulse", false, true);
    const url = fetcher.mock.calls[0]![0];
    expect(url.searchParams.get("q")).toContain("collection:netlabels");
    expect(results.map(({ id }) => id)).toEqual(["archive-licensed"]);
    expect(results[0]?.url).toBe("https://archive.org/details/archive-licensed");
    expect(
      openAudioLicense("https://creativecommons.org.evil.example/licenses/by/4.0/")
    ).toBeUndefined();
  });

  it("checks source metadata before exposing bounded public tracks and rejects off-domain redirects", async () => {
    const metadata = {
      metadata: {
        identifier: "fixture-archive-record",
        title: "Field Tape",
        creator: "Fixture",
        mediatype: "audio",
        licenseurl: "https://creativecommons.org/licenses/by-sa/4.0/",
      },
      files: [
        { name: "track.flac", size: "7000" },
        { name: "track.mp3", size: "2000", original: "track.flac" },
        { name: "private.mp3", size: "2000", private: "true" },
        { name: "../unrelated.mp3", size: "2000" },
      ],
    };
    const fetcher = vi.fn(async (url: URL) =>
      url.pathname.startsWith("/metadata")
        ? Response.json(metadata)
        : new Response(null, {
            status: 302,
            headers: { location: "https://example.com/recording.mp3" },
          })
    );
    vi.stubGlobal("fetch", fetcher);
    const tracks = await archiveTracks("fixture-archive-record");
    expect(tracks.map(({ file }) => file)).toEqual(["track.mp3"]);
    await expect(fetchArchiveAudio(tracks[0]!)).rejects.toThrow(/could not supply/);
    expect(fetcher.mock.calls.map(([url]) => url.hostname)).toEqual(["archive.org", "archive.org"]);
  });
});

it("only returns releases with exact Archive subject evidence in genre search", async () => {
  const fetch_ = vi.fn(async (_url: URL) =>
    Response.json({
      response: {
        docs: [
          { identifier: "fixture-title", title: "Hard Techno", subject: ["Ambient"] },
          {
            identifier: "fixture-phrase",
            title: "Unrelated",
            subject: ["Hard Techno Compilation"],
          },
          {
            identifier: "fixture-tag",
            title: "Underground EP",
            subject: "Acid; Archive; hArD tEcHnO; Electronic",
          },
        ],
      },
    })
  );
  vi.stubGlobal("fetch", fetch_);
  const result = await searchInternetArchive("hard techno", false, false, true);
  expect(fetch_.mock.calls[0]?.[0].searchParams.get("q")).toBe(
    'collection:netlabels AND mediatype:audio AND subject:"hard techno"'
  );
  expect(result.map((item) => [item.id, item.tags[0]])).toEqual([["fixture-tag", "hArD tEcHnO"]]);
});
