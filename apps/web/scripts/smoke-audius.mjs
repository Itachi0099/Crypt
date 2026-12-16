import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";

const origin = "https://crypt-review.vercel.app";
const revision = process.argv[2];
assert.match(revision ?? "", /^[0-9a-f]{40}$/, "Expected a full deployment Git SHA");

const track = "ROVA - Body Rock";
const stream = "https://api.audius.co/v1/tracks/JajjkjY/stream?app_name=Crypt";
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const result = await page.goto(`${origin}/discover`);
  assert.equal(result?.status(), 200, "Could not open production discovery");
  await expect(page.getByRole("link", { name: "Source on GitHub" })).toHaveAttribute(
    "href",
    `https://github.com/Itachi0099/Crypt/tree/${revision}`,
    { timeout: 20_000 }
  );

  await page.getByLabel("Search type").selectOption("track");
  await page.getByRole("textbox", { name: "Catalog search" }).fill("ROVA Body Rock");
  await page.getByRole("button", { name: "Search live catalogs" }).click();
  const card = page.getByRole("article").filter({
    has: page.getByRole("heading", { name: track, exact: true }),
  });
  await card.getByRole("button", { name: "Listen in Crypt" }).click({ timeout: 30_000 });
  const player = card.getByLabel(`Play ${track}`);
  await expect(player).toHaveAttribute("src", stream, { timeout: 20_000 });
  await player.press("Space");

  await expect
    .poll(
      () =>
        player.evaluate((audio) =>
          audio.paused || audio.muted || audio.volume <= 0 || audio.readyState < 2
            ? 0
            : audio.currentTime
        ),
      { message: "The real Audius stream did not advance in Crypt’s player", timeout: 25_000 }
    )
    .toBeGreaterThan(1);
  const seconds = await player.evaluate((audio) => audio.currentTime);
  assert.equal(new URL(page.url()).origin, origin, "Playback left the Crypt site");
  console.log(
    `Production Audius playback passed: ${track} advanced to ${seconds.toFixed(2)} s inside Crypt.`
  );
} finally {
  await browser.close();
}
