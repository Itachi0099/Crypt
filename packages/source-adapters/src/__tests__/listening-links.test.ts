import { expect, it } from "vitest";
import { listeningLink } from "../listening-links.js";

it("keeps the exact streaming album or recording, including the Apple Music song identifier", () => {
  expect(
    listeningLink(
      "release",
      "https://open.spotify.com/intl-de/album/5g5JAnBYxmaTMVvh6RnA1c?si=tracking",
      "free streaming"
    )
  ).toEqual({ service: "Spotify", url: "https://open.spotify.com/album/5g5JAnBYxmaTMVvh6RnA1c" });
  expect(
    listeningLink(
      "track",
      "https://music.apple.com/us/album/some-record/123?i=456&uo=4",
      "streaming"
    )
  ).toEqual({
    service: "Apple Music",
    url: "https://music.apple.com/us/album/some-record/123?i=456",
  });
  expect(
    listeningLink("track", "https://music.apple.com/us/album/some-record/123", "streaming")
  ).toBeUndefined();
  expect(
    listeningLink("track", "https://soundcloud.com/test-act/test-track", "soundcloud")
  ).toEqual({ service: "SoundCloud", url: "https://soundcloud.com/test-act/test-track" });
});

it("rejects catalog pages, unrelated resource types, and lookalike streaming domains", () => {
  expect(
    listeningLink("release", "https://www.discogs.com/release/750", "discogs")
  ).toBeUndefined();
  expect(
    listeningLink(
      "release",
      "https://open.spotify.com.evil.test/album/5g5JAnBYxmaTMVvh6RnA1c",
      "streaming"
    )
  ).toBeUndefined();
  expect(
    listeningLink(
      "track",
      "https://open.spotify.com/album/5g5JAnBYxmaTMVvh6RnA1c",
      "free streaming"
    )
  ).toBeUndefined();
});
