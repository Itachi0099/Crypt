import { expect, test } from "@playwright/test";

test("opens the no-login Taste Map, then prefills one explicit artist search", async ({ page }) => {
  const requested: URL[] = [];
  await page.route("**/api/discover?*", async (route) => {
    requested.push(new URL(route.request().url()));
    await route.fulfill({ json: { sources: [] } });
  });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.getByRole("link", { name: "Explore a taste map" }).click();
  await expect(page).toHaveURL(/\/taste-map$/);
  await expect(page.getByRole("heading", { name: "Taste Map" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(page.getByRole("link", { name: "See the label credit" })).toHaveAttribute(
    "href",
    "https://netlabelarchive.org/2009/07/29/ykyk017/"
  );
  await expect(page.getByText(/selected by hand, not results from a live search/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Help improve this trail on GitHub" })).toHaveAttribute(
    "href",
    "https://github.com/Itachi0099/Crypt/issues/new?template=suggest-source.yml"
  );
  await expect(page.getByRole("link", { name: "Open SymphonyGraph" })).toHaveAttribute(
    "href",
    "https://music-taste-graph.vercel.app/"
  );

  await page.getByRole("button", { name: "Show starting points" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Enter at least one" })).toBeVisible();
  await page.getByRole("textbox", { name: "Artist 1" }).fill("Damru");
  await page.getByRole("textbox", { name: "Artist 2" }).fill(" Ｄａｍｒｕ ");
  await page.getByRole("textbox", { name: "Artist 3" }).fill("Lifafa");
  await page.getByRole("button", { name: "Show starting points" }).click();
  await expect(page.getByRole("link", { name: "Search Damru" })).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Search Lifafa" })).toBeVisible();
  await page.getByRole("link", { name: "Search Damru" }).click();
  await expect(page.getByRole("textbox", { name: "Catalog search" })).toHaveValue("Damru");
  await expect(page.getByRole("combobox", { name: "Search type" })).toHaveValue("artist");
  expect(requested).toHaveLength(0);

  await page.getByRole("button", { name: "Search live catalogs" }).click();
  await expect.poll(() => requested.length).toBeGreaterThan(0);
  for (const url of requested) {
    expect(url.searchParams.get("q")).toBe("Damru");
    expect(url.searchParams.get("kind")).toBe("artist");
    expect(url.search).not.toContain("Lifafa");
  }
});

test("keeps plain discovery in release-search mode", async ({ page }) => {
  await page.goto("/discover");
  await expect(page.getByRole("textbox", { name: "Catalog search" })).toHaveValue("");
  await expect(page.getByRole("combobox", { name: "Search type" })).toHaveValue("release");
});
