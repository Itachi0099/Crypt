// @vitest-environment node

import { afterEach, expect, it, vi } from "vitest";
import { audiusTracks, searchAudius } from "../lib/audius";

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

it("returns only tracks Audius marks as publicly streamable", async () => {
  const request = vi.fn(async () =>
    Response.json({
      data: [
        { id: "Public1", title: "Public track", is_streamable: true, access: { stream: true } },
        { id: "Gated", title: "Gated track", is_streamable: true, access: { stream: false } },
        { id: "Private", title: "Private track", is_streamable: false, access: { stream: true } },
      ],
    })
  );
  vi.stubGlobal("fetch", request);
  await expect(audiusTracks("release", "z8w5p")).resolves.toEqual([
    {
      id: "Public1",
      title: "Public track",
      url: "https://api.audius.co/v1/tracks/Public1/stream?app_name=Crypt",
    },
  ]);
  expect(request).toHaveBeenCalledWith(
    new URL("https://api.audius.co/v1/playlists/z8w5p/tracks?app_name=Crypt&limit=12"),
    expect.any(Object)
  );
});
