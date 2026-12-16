import { expect, test } from "@playwright/test";

function wav(frequency: number) {
  const rate = 11025;
  const frames = rate * 4;
  const data = Buffer.alloc(44 + frames * 2);
  data.write("RIFF", 0);
  data.writeUInt32LE(data.length - 8, 4);
  data.write("WAVEfmt ", 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(1, 22);
  data.writeUInt32LE(rate, 24);
  data.writeUInt32LE(rate * 2, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write("data", 36);
  data.writeUInt32LE(frames * 2, 40);
  for (let i = 0; i < frames; i++)
    data.writeInt16LE(
      Math.round(6000 * Math.sin((2 * Math.PI * frequency * i) / rate)),
      44 + i * 2
    );
  return data;
}

test("ranks eligible Archive recordings against a local reference", async ({ page }) => {
  const fixtures = [
    { name: "Low field tape", id: "low-demo", hz: 184 },
    { name: "High field tape", id: "high-demo", hz: 3000 },
  ];
  const licenseUrl = "https://creativecommons.org/licenses/by/4.0/";
  await page.route("**/api/discover?*", (route) =>
    route.fulfill({
      json: {
        sources: [
          {
            source: "Internet Archive",
            items: fixtures.map(({ id, name }) => ({
              id,
              name,
              source: "Internet Archive",
              kind: "release",
              url: `https://archive.org/details/${id}`,
              archivedReleaseId: id,
              credits: ["Fixture artist"],
              related: [],
              tags: [],
              licenseUrl,
            })),
          },
        ],
      },
    })
  );
  await page.route("**/api/archive/tracks?*", (route) => {
    const item = new URL(route.request().url()).searchParams.get("item");
    const entry = fixtures.find(({ id }) => id === item)!;
    return route.fulfill({
      json: {
        tracks: [
          {
            archiveId: entry.id,
            file: `${entry.id}.wav`,
            title: entry.name,
            release: entry.name,
            creator: "Fixture artist",
            bytes: wav(entry.hz).byteLength,
            mime: "audio/wav",
            sourceUrl: `https://archive.org/details/${entry.id}`,
            licenseUrl,
          },
        ],
      },
    });
  });
  await page.route("**/api/archive/audio?*", (route) => {
    const item = new URL(route.request().url()).searchParams.get("item");
    return route.fulfill({
      body: wav(fixtures.find(({ id }) => id === item)!.hz),
      contentType: "audio/wav",
    });
  });
  await page.goto("/discover");
  await page.getByRole("button", { name: "Browse audio-ready netlabels" }).click();
  await page.getByRole("button", { name: "Queue recordings from search" }).click();
  await expect(page.getByText("Queued 2 recordings.")).toBeVisible();
  await page.getByLabel("Use a local reference recording").setInputFiles({
    name: "reference.wav",
    mimeType: "audio/wav",
    buffer: wav(180),
  });
  await page.getByRole("button", { name: "Compare recordings" }).click();
  const ranked = page.getByRole("region", { name: "Ranked audio matches" });
  await expect(ranked.getByRole("listitem")).toHaveCount(2);
  await expect(ranked.getByRole("listitem").first()).toContainText("Low field tape");
});

test("opens the official Archive player when a release has no short highlight", async ({
  page,
}) => {
  const item = "CWR003ECandCC-YUKONJACKATTACK";
  const record = {
    id: "catalog-archive-fixture",
    name: "Yukon Jack Attack",
    sourceName: "Internet Archive",
    sourceUrl: `https://archive.org/details/${item}`,
    kind: "Release",
  };
  await page.route("**/api/investigations/archive-fixture", (route) =>
    route.fulfill({
      json: {
        id: "archive-fixture",
        title: record.name,
        state: "completed",
        dataOrigin: "real",
        completedTasks: 1,
        failedTasks: 0,
        tasks: [{ id: "archive-task", state: "completed", engineName: "Archive", depth: 0 }],
        findings: [],
        targetCatalog: record,
      },
    })
  );
  await page.route("**/api/investigations/archive-fixture/highlight?*", (route) =>
    route.fulfill({ json: { links: [], query: record.name } })
  );
  await page.route(`https://archive.org/embed/${item}`, (route) =>
    route.fulfill({ contentType: "text/html", body: "<title>Archive player fixture</title>" })
  );
  await page.goto("/investigate?run=archive-fixture");
  await expect(page.getByText("1 completed · 0 findings")).toBeVisible();
  const header = page.getByRole("heading", { name: "Investigation progress" }).locator("..");
  await expect(header.getByText("REAL", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Try a short highlight" }).click();
  await expect(page.getByText("No short highlight found.", { exact: false })).toBeVisible();

  await page.getByRole("button", { name: "Show original player" }).click();
  const player = page.locator('iframe[title="Internet Archive player for Yukon Jack Attack"]');
  await expect(player).toHaveAttribute("src", `https://archive.org/embed/${item}`);
  await page.getByRole("button", { name: "Close Archive player" }).click();
  await expect(player).toHaveCount(0);
});

const deckFixture = {
  id: "record-deck-fixture",
  name: "Sleeve Notes EP",
  sourceName: "Internet Archive",
  sourceUrl: "https://archive.org/details/record-deck-fixture",
  kind: "Release",
};

for (const playable of [true, false]) {
  test(`record deck ${playable ? "tracks real playback" : "keeps the source when audio fails"}`, async ({
    page,
  }) => {
    await page.route("**/api/investigations/deck-test", (route) =>
      route.fulfill({
        json: {
          id: "deck-test",
          title: deckFixture.name,
          state: "completed",
          dataOrigin: "real",
          completedTasks: 1,
          failedTasks: 0,
          tasks: [],
          findings: [],
          targetCatalog: deckFixture,
        },
      })
    );
    await page.route("**/api/investigations/deck-test/highlight?*", (route) =>
      route.fulfill({
        body: playable ? wav(180) : Buffer.from("invalid recording"),
        contentType: "audio/wav",
        headers: {
          "X-Crypt-Highlight": encodeURIComponent(
            JSON.stringify({
              track: "Amber Groove",
              artist: "Fixture Artist",
              release: deckFixture.name,
              sourceUrl: deckFixture.sourceUrl,
              licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
              start: 42,
              duration: 4,
            })
          ),
        },
      })
    );
    await page.setViewportSize({ width: playable ? 1100 : 375, height: 812 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/investigate?run=deck-test");
    await page.getByRole("button", { name: "Try a short highlight" }).click();
    const deck = page.getByRole("region", { name: "Amber Groove" });
    await expect(deck.getByText("Fixture Artist")).toBeVisible();
    await expect(deck.getByText(deckFixture.name, { exact: true })).toBeVisible();
    await expect(
      deck.getByRole("link", { name: "Open original on Internet Archive" })
    ).toHaveAttribute("href", deckFixture.sourceUrl);
    if (!playable) {
      await expect(deck.getByRole("status")).toHaveText("Can’t play this highlight here");
      await expect(deck).toHaveAttribute("data-playback", "error");
      await expect(deck.getByRole("button", { name: "Play highlight" })).toBeDisabled();
      return;
    }
    await expect(deck.getByRole("status")).toHaveText("Ready to play");
    await expect(deck).toHaveAttribute("data-playback", "ready");
    await deck.getByRole("button", { name: "Play highlight" }).click();
    await expect(deck).toHaveAttribute("data-playback", "playing");
    await expect(deck.getByRole("status")).toHaveText("Now playing");
    const screenshot = process.env.CRYPT_DECK_SCREENSHOT;
    if (screenshot) await deck.screenshot({ path: screenshot });
    await deck.getByRole("button", { name: "Pause highlight" }).click();
    await expect(deck.getByRole("status")).toHaveText("Paused");
    await expect(deck).toHaveAttribute("data-playback", "paused");
  });
}

test("shows Archive results while MusicBrainz is busy and retries only MusicBrainz", async ({
  page,
}) => {
  let archiveRequests = 0;
  let musicBrainzRequests = 0;
  let releaseFirstRequest!: () => void;
  const firstRequest = new Promise<void>((resolve) => {
    releaseFirstRequest = resolve;
  });

  await page.route("**/api/discover?*", async (route) => {
    const source = new URL(route.request().url()).searchParams.get("source");
    if (source === "archive") {
      archiveRequests++;
      return route.fulfill({
        json: {
          sources: [
            {
              source: "Internet Archive",
              items: [
                {
                  id: "archive-item",
                  name: "Archive tape",
                  source: "Internet Archive",
                  kind: "release",
                  url: "https://archive.org/details/archive-item",
                  credits: [],
                  tags: [],
                  related: [],
                },
              ],
            },
          ],
        },
      });
    }

    if (source !== "musicbrainz") return route.fulfill({ json: { sources: [] } });
    if (++musicBrainzRequests === 1) {
      await firstRequest;
      return route.fulfill({
        json: { sources: [{ source: "MusicBrainz", items: [], error: "MusicBrainz is busy." }] },
      });
    }
    return route.fulfill({ json: { sources: [{ source: "MusicBrainz", items: [] }] } });
  });

  try {
    await page.goto("/discover");
    await page.getByRole("textbox", { name: "Catalog search" }).fill("Archive tape");
    await page.getByRole("button", { name: "Search live catalogs" }).click();
    await expect(page.getByRole("heading", { name: "Archive tape" })).toBeVisible();
    await expect(page.getByText(/Results are ready.*MusicBrainz/)).toBeVisible();
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: "Results are ready. More catalogs are still being checked." })
    ).toHaveCount(1);
    releaseFirstRequest();
    await page.getByRole("button", { name: "Retry MusicBrainz" }).click();
    await expect(page.getByRole("button", { name: "Retry MusicBrainz" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Archive tape" })).toBeVisible();
    expect(archiveRequests).toBe(1);
    expect(musicBrainzRequests).toBe(2);
  } finally {
    releaseFirstRequest();
  }
});

test("plays, saves, and shares a search find with its evidence", async ({ page, browser }) => {
  const anchor = {
    id: "anchor-tape",
    kind: "release",
    source: "Internet Archive",
    url: "https://archive.org/details/anchor-tape",
    name: "Harbour Recordings",
    credits: ["Tide Operator"],
    tags: ["dub techno"],
    related: [],
  };
  const related = {
    ...anchor,
    id: "related-tape",
    name: "Outward Currents",
    url: "https://archive.org/details/related-tape",
  };
  await page.route("**/api/discover?*", async (route) => {
    const { searchParams } = new URL(route.request().url());
    const source = searchParams.get("source");
    if (source !== "archive") return route.fulfill({ json: { sources: [] } });
    const next = searchParams.get("by") === "archive-credit";
    const items = next
      ? [
          anchor,
          {
            ...related,
            id: "wrong-credit",
            name: "False match",
            url: "https://archive.org/details/wrong-credit",
            credits: ["Tide Operators"],
          },
          related,
        ]
      : [anchor];
    return route.fulfill({ json: { sources: [{ source: "Internet Archive", items }] } });
  });
  await page.route("https://archive.org/embed/related-tape", (route) =>
    route.fulfill({ contentType: "text/html", body: "<title>Archive player fixture</title>" })
  );
  await page.goto("/discover");
  await page.getByRole("textbox", { name: "Catalog search" }).fill(anchor.name);
  await page.getByRole("button", { name: "Search live catalogs" }).click();
  const finds = page.getByRole("region", { name: "Found while you searched" });
  await expect(finds.getByRole("heading", { name: related.name })).toBeVisible();
  await expect(finds.getByText("False match")).toHaveCount(0);
  await expect(
    finds.getByText(/lists “Tide Operator” on this release and on “Harbour Recordings”/)
  ).toBeVisible();
  await expect(finds.getByRole("link", { name: "Open find" })).toHaveAttribute("href", related.url);
  await expect(finds.getByRole("link", { name: /View evidence/ })).toHaveAttribute(
    "href",
    anchor.url
  );
  await expect(page).toHaveURL(/\/discover$/);
  await finds.getByRole("button", { name: "Listen", exact: true }).click();
  await expect(
    finds.locator('iframe[title="Internet Archive player for Outward Currents"]')
  ).toHaveAttribute("src", "https://archive.org/embed/related-tape");
  await finds.getByRole("button", { name: "Save to vault" }).click();
  await expect(finds.getByRole("button", { name: "Saved to vault" })).toBeDisabled();
  await finds.getByRole("link", { name: "Open vault" }).click();
  await expect(page).toHaveURL(/\/vault#saved-real-/);
  await page.reload();
  const saved = page
    .getByRole("article")
    .filter({ has: page.getByRole("heading", { name: related.name }) });
  await expect(saved).toHaveCount(1);
  await expect(saved.getByText(/lists “Tide Operator”/)).toBeVisible();
  await expect(saved.getByRole("link", { name: "View evidence" })).toHaveAttribute(
    "href",
    anchor.url
  );
  await page.getByRole("button", { name: "Share collection" }).click();
  const shareUrl = await page
    .getByRole("link", { name: "Open shared collection" })
    .getAttribute("href");
  expect(shareUrl).toMatch(/^\/share\/[A-Za-z0-9_-]{32}$/);
  const guest = await browser.newPage({ baseURL: new URL(page.url()).origin });
  try {
    await guest.route("https://archive.org/embed/related-tape", (route) =>
      route.fulfill({ contentType: "text/html", body: "<title>Archive player fixture</title>" })
    );
    const shared = await guest.goto(shareUrl!);
    expect(shared?.ok()).toBe(true);
    await expect(guest.getByRole("heading", { name: "Live discoveries" })).toBeVisible();
    await expect(guest.getByText(/lists “Tide Operator”/)).toBeVisible();
    await expect(guest.getByRole("button", { name: "Remove" })).toHaveCount(0);
    await guest.getByRole("button", { name: "Listen", exact: true }).click();
    await expect(
      guest.locator('iframe[title="Internet Archive player for Outward Currents"]')
    ).toHaveAttribute("src", "https://archive.org/embed/related-tape");
    const collectionId = new URL(page.url()).hash.slice(1);
    const attempt = await guest.request.post("/api/vault/share", {
      data: { action: "revoke", collectionId },
    });
    expect(attempt.status()).toBe(404);
    await page.getByRole("button", { name: "Turn off sharing" }).click();
    await expect(page.getByText("Share link turned off.")).toBeVisible();
    expect((await guest.reload())?.status()).toBe(404);
  } finally {
    await guest.close();
  }
  await saved.getByRole("button", { name: "Remove" }).click();
  await expect(saved).toHaveCount(0);
});

test("reviews guest suggestions before showing them in a shared collection", async ({
  page,
  browser,
}) => {
  const collection = await page.request.post("/api/vault", {
    data: { action: "create", title: "Listener picks", origin: "real" },
  });
  expect(collection.status()).toBe(201);
  await page.goto("/vault");
  await page.getByRole("button", { name: "Share collection" }).click();
  const path = await page
    .getByRole("link", { name: "Open shared collection" })
    .getAttribute("href");
  expect(path).toMatch(/^\/share\//);
  const token = path!.split("/").at(-1);
  const guest = await browser.newPage({ baseURL: new URL(page.url()).origin });
  try {
    await guest.goto(path!);
    await guest.getByText("Suggest a track", { exact: true }).click();
    await guest.getByLabel("Track title").fill("Listener tape");
    await guest
      .getByLabel("Public music link")
      .fill("https://archive.org/details/listener-tape?utm_source=chat");
    await guest.getByLabel("Why it fits (optional)").fill("Fits the late-night dub sound.");
    await guest.getByRole("button", { name: "Send suggestion" }).click();
    await expect(guest.getByText("Suggestion sent for review.")).toBeVisible();

    const duplicate = await guest.request.post("/api/vault/suggestions", {
      data: { token, title: "Same tape", url: "https://archive.org/details/listener-tape" },
    });
    expect(duplicate.status()).toBe(409);
    const decline = await guest.request.post("/api/vault/suggestions", {
      data: {
        token,
        title: "Another tape",
        url: "https://archive.org/details/another-listener-tape",
      },
    });
    expect(decline.status()).toBe(201);
    await guest.reload();
    await expect(guest.getByRole("heading", { name: "Listener tape" })).toHaveCount(0);

    const vault = await page.request.get("/api/vault").then((r) => r.json());
    const pendingId = vault[0].suggestions[0].id;
    const unauthorized = await guest.request.post("/api/vault/suggestions/review", {
      data: { id: pendingId, decision: "approved" },
    });
    expect(unauthorized.status()).toBe(404);

    await page.reload();
    await page.getByRole("button", { name: "Approve Listener tape" }).click();
    await expect(page.getByRole("button", { name: "Approve Listener tape" })).toHaveCount(0);
    await page.getByRole("button", { name: "Decline Another tape" }).click();
    await expect(page.getByRole("button", { name: "Decline Another tape" })).toHaveCount(0);

    await guest.route("https://archive.org/embed/listener-tape", (route) =>
      route.fulfill({ body: "<title>Listener tape fixture</title>", contentType: "text/html" })
    );
    await guest.reload();
    await expect(guest.getByRole("heading", { name: "Listener tape" })).toBeVisible();
    await expect(guest.getByText("Fits the late-night dub sound.")).toBeVisible();
    await expect(guest.getByRole("heading", { name: "Another tape" })).toHaveCount(0);
    await guest.getByRole("button", { name: "Listen to source" }).click();
    await expect(
      guest.locator('iframe[title="Internet Archive player for Listener tape"]')
    ).toHaveAttribute("src", "https://archive.org/embed/listener-tape");
  } finally {
    await guest.close();
  }
});

test("offers listening searches when a credited release has no verified links", async ({
  page,
}) => {
  const id = "609f63aa-ed64-452e-8aba-1fcd20d503d0";
  const artist = { id, name: "Sunburned Hand of the Man", kind: "artist" };
  const release = {
    id: "71a36bca-5b1d-4418-80cd-875ab24d276d",
    name: "ROCK ROCK ROCK ROCK",
    source: "MusicBrainz",
    kind: "release",
    url: "https://musicbrainz.org/release/71a36bca-5b1d-4418-80cd-875ab24d276d",
    credits: [artist.name],
    tags: [],
    related: [artist],
  };
  await page.route("**/api/discover?*", (route) =>
    route.fulfill({
      json: {
        sources: [{ source: "MusicBrainz", items: [release] }],
      },
    })
  );
  await page.route("**/api/discover/listen?*", (route) => {
    const params = new URL(route.request().url()).searchParams;
    expect(params.get("url")).toBe(release.url);
    expect(params.get("artist")).toBe(`https://musicbrainz.org/artist/${id}`);
    return route.fulfill({ json: { links: [], fromArtist: true } });
  });

  await page.goto("/discover");
  await page.getByRole("textbox", { name: "Catalog search" }).fill(release.name);
  await page.getByRole("button", { name: "Search live catalogs" }).click();
  const finds = page.getByRole("region", { name: "Found while you searched" });
  await finds.getByRole("button", { name: "Check listening links" }).click();
  await expect(
    finds.getByText("No verified listening link was found for this find.")
  ).toBeVisible();
  await expect(finds.getByRole("link", { name: "Search Bandcamp" })).toBeVisible();
  await expect(finds.getByRole("link", { name: "Search YouTube" })).toBeVisible();
  await expect(finds.getByRole("button", { name: "Close listening options" })).toBeVisible();
});

test("plays an available Audius track inside discovery", async ({ page }) => {
  const track = {
    id: "JajjkjY",
    name: "ROVA - Body Rock",
    source: "Audius",
    kind: "track",
    url: "https://audius.co/cooprecsmusic/rova-body-rock",
    credits: ["Coop Records"],
    tags: [],
    related: [],
  };
  const stream = `https://api.audius.co/v1/tracks/${track.id}/stream?app_name=Crypt`;
  await page.route("**/api/discover?*", (route) =>
    route.fulfill({ json: { sources: [{ source: "Audius", items: [track] }] } })
  );
  await page.route("**/api/discover/audius?*", (route) =>
    route.fulfill({ json: { tracks: [{ id: track.id, title: track.name, url: stream }] } })
  );
  await page.route(stream, (route) => route.fulfill({ body: wav(180), contentType: "audio/wav" }));

  await page.goto("/discover");
  await page.getByRole("combobox", { name: "Search type" }).selectOption("track");
  await page.getByRole("textbox", { name: "Catalog search" }).fill(track.name);
  await page.getByRole("button", { name: "Search live catalogs" }).click();
  const result = page.getByRole("article").filter({ hasText: track.name });
  await expect(result.getByRole("link", { name: "Open source record" })).toHaveCount(0);
  await result.getByRole("button", { name: "Listen in Crypt" }).click();
  const player = result.getByLabel(`Play ${track.name}`);
  await expect(player).toBeVisible();
  await player.evaluate((element: HTMLAudioElement) => element.play());
  await expect
    .poll(() => player.evaluate((element: HTMLAudioElement) => element.currentTime))
    .toBeGreaterThan(0);
  await expect(result.getByRole("link", { name: "Open on Audius" })).toHaveAttribute(
    "href",
    track.url
  );
});
