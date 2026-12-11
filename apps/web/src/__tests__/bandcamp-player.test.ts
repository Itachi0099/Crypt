// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import { bandcampPlayer, publishedBandcampPlayer } from "../lib/bandcamp-player";

afterEach(() => vi.unstubAllGlobals());

it("uses official embed metadata and opens an album with its tracklist", () => {
  expect(
    publishedBandcampPlayer(
      '<meta content="https://bandcamp.com/EmbeddedPlayer/v=2/album=4082104177/tracklist=false/" property="og:video">',
      "album"
    )
  ).toMatchObject({
    kind: "album",
    url: expect.stringContaining("https://bandcamp.com/EmbeddedPlayer/album=4082104177/"),
  });
});

it("requires the actual track and rejects lookalike embed hosts", () => {
  expect(
    publishedBandcampPlayer(
      '<meta property="twitter:player" content="https://bandcamp.com/EmbeddedPlayer/album=123/">',
      "track"
    )
  ).toBeUndefined();
  expect(
    publishedBandcampPlayer(
      '<meta property="og:video" content="https://bandcamp.com.example.org/EmbeddedPlayer/track=123/">',
      "track"
    )
  ).toBeUndefined();
});

it("declines redirects away from the public Bandcamp host", async () => {
  const fetcher = vi.fn(
    async () =>
      new Response(null, {
        status: 301,
        headers: { Location: "https://example.test/album/external" },
      })
  );
  vi.stubGlobal("fetch", fetcher);
  await expect(
    bandcampPlayer("https://fixture.bandcamp.com/album/public", new AbortController().signal)
  ).rejects.toMatchObject({ status: 404 });
  expect(fetcher).toHaveBeenCalledTimes(1);
});
