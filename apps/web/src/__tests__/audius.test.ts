// @vitest-environment node

import { afterEach, expect, it, vi } from "vitest";
import { searchAudius } from "../lib/audius";

afterEach(() => vi.unstubAllGlobals());

it("maps an Audius album to its public permalink and discards unsafe source URLs", async () => {
  const user = { id: "user1", handle: "dust-label", name: "Dust Label" };
  const request = vi.fn(async () =>
    Response.json({
      data: {
        users: [],
        tracks: [],
        albums: [
          {
            id: "album1",
            playlist_name: "Field Dubs",
            permalink: "/dust-label/album/field-dubs",
            user,
          },
          {
            id: "album2",
            playlist_name: "Unknown",
            permalink: "//unknown.example/album/foo",
            user,
          },
        ],
      },
    })
  );
  vi.stubGlobal("fetch", request);

  const result = await searchAudius("release", "Field Dubs");
  expect(request).toHaveBeenCalledWith(expect.any(URL), expect.any(Object));
  expect(result).toEqual([
    expect.objectContaining({
      name: "Field Dubs",
      source: "Audius",
      kind: "release",
      url: "https://audius.co/dust-label/album/field-dubs",
      credits: ["Dust Label"],
    }),
  ]);
});
