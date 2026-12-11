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
