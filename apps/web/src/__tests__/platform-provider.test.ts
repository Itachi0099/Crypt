// @vitest-environment node

import { classifyPlatformUrl } from "@crypt/source-adapters";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  configuredPlatformSearch,
  fetchPlatformPreview,
  searchNativePlatform,
} from "../lib/platform-provider";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("official platform lookups", () => {
  it("shows a SoundCloud preview without copying the widget or audio URL", async () => {
    const fetcher = vi.fn(async (_url: URL, _options: RequestInit) =>
      Response.json({
        title: "Quiet Storm by Producer",
        author_name: "Producer",
        html: "<iframe></iframe>",
        thumbnail_url: "https://example.org/thumbnail",
      })
    );
    vi.stubGlobal("fetch", fetcher);
    const destination = classifyPlatformUrl("https://soundcloud.com/producer/quiet-storm")!;
    expect(await fetchPlatformPreview(destination)).toEqual({
      destination,
      title: "Quiet Storm by Producer",
      credit: "Producer",
    });
    expect(fetcher.mock.calls[0]![0].href).toContain("https://soundcloud.com/oembed?");
    expect(fetcher.mock.calls[0]![1].cache).toBe("no-store");
  });

  it("uses a Discogs token in the authorization header and returns only source-linked metadata", async () => {
    vi.stubEnv("CRYPT_DISCOGS_TOKEN", "test-only-token");
    const fetcher = vi.fn(async (_url: URL, _options: RequestInit) =>
      Response.json({
        results: [
          {
            title: "Producer - Quiet Storm",
            uri: "/release/72004-Producer-Quiet-Storm",
            year: "2001",
            thumb: "image",
          },
          { title: "Unexpected destination", uri: "//other.example/release/1111" },
        ],
      })
    );
    vi.stubGlobal("fetch", fetcher);
    const list = await searchNativePlatform("discogs", "release", "Quiet Storm");
    expect(list).toEqual([
      {
        destination: {
          platform: "Discogs",
          pageKind: "release",
          url: "https://www.discogs.com/release/72004",
        },
        title: "Producer - Quiet Storm",
        year: "2001",
      },
    ]);
    const [url, options] = fetcher.mock.calls[0]!;
    expect(url.hostname).toBe("api.discogs.com");
    expect(url.search).not.toContain("test-only-token");
    expect(new Headers(options.headers).get("authorization")).toBe("Discogs token=test-only-token");
  });

  it("uses a Discogs app key and secret for public search when no token is set", async () => {
    vi.stubEnv("CRYPT_DISCOGS_TOKEN", "");
    vi.stubEnv("CRYPT_DISCOGS_CONSUMER_KEY", "test-only-key");
    vi.stubEnv("CRYPT_DISCOGS_CONSUMER_SECRET", "test-only-secret");
    const fetcher = vi.fn(async (_url: URL, _options: RequestInit) =>
      Response.json({ results: [] })
    );
    vi.stubGlobal("fetch", fetcher);
    expect(configuredPlatformSearch().discogs).toBe(true);
    await expect(searchNativePlatform("discogs", "artist", "Example")).resolves.toEqual([]);
    const [url, options] = fetcher.mock.calls[0]!;
    expect(url.search).toBe("?q=Example&type=artist&per_page=12");
    expect(new Headers(options.headers).get("authorization")).toBe(
      "Discogs key=test-only-key, secret=test-only-secret"
    );
  });

  it("keeps SoundCloud app credentials off search requests and credits the uploader", async () => {
    vi.stubEnv("CRYPT_SOUNDCLOUD_CLIENT_ID", "test-id");
    vi.stubEnv("CRYPT_SOUNDCLOUD_CLIENT_SECRET", "test-secret");
    const fetcher = vi.fn(async (url: URL, _options: RequestInit) =>
      url.hostname === "secure.soundcloud.com"
        ? Response.json({ access_token: "test-access", expires_in: 3600 })
        : Response.json({
            collection: [
              {
                title: "Night Walk",
                permalink_url: "https://soundcloud.com/producer/night-walk",
                user: { username: "Producer" },
              },
            ],
          })
    );
    vi.stubGlobal("fetch", fetcher);
    const results = await searchNativePlatform("soundcloud", "track", "Night Walk");
    expect(results[0]).toMatchObject({ title: "Night Walk", uploader: "Producer" });
    const [token, search] = fetcher.mock.calls;
    expect(token![0].hostname).toBe("secure.soundcloud.com");
    expect(search![0].hostname).toBe("api.soundcloud.com");
    expect(new Headers(search![1].headers).get("authorization")).toBe("OAuth test-access");
  });
});
