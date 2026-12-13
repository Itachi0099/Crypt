import { expect, test } from "@playwright/test";

test("opens live discovery from the home page", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Crypt/i);
  await expect(page.getByRole("heading", { name: "Dig below the surface." })).toBeVisible();
  await page.getByRole("link", { name: "Start digging" }).click();
  await expect(page).toHaveURL(/\/discover$/);
  await expect(page.getByRole("link", { name: "Source on GitHub" })).toHaveAttribute(
    "href",
    /^https:\/\/github\.com\/Itachi0099\/Crypt(?:\/tree\/[0-9a-f]{40})?$/
  );
});

test("a first-time visitor can choose a real trail, direct listen, or evidenced genre", async ({
  page,
}) => {
  const queries: URL[] = [];
  await page.route("**/api/discover?*", (route) => {
    const url = new URL(route.request().url());
    queries.push(url);
    return route.fulfill({
      json: {
        sources: [
          {
            source: "Internet Archive",
            items:
              url.searchParams.get("q")?.toLowerCase() === "industrial hardstyle"
                ? []
                : [
                    {
                      id: "fixture",
                      archivedReleaseId: "fixture",
                      kind: "release",
                      name: "An unexpected release",
                      source: "Internet Archive",
                      url: "https://archive.org/details/fixture",
                      credits: [],
                      related: [],
                      tags: [url.searchParams.get("q")],
                    },
                  ],
          },
        ],
      },
    });
  });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.getByRole("link", { name: "Start digging" }).click();
  await expect(page.getByRole("link", { name: "Try a real trail" })).toHaveAttribute(
    "href",
    "/taste-map#taste-preset-title"
  );
  await expect(
    page.getByRole("link", { name: /Listen on Internet Archive.*Mtnada/ })
  ).toHaveAttribute("href", "https://archive.org/details/YkYk017");
  await page.getByRole("textbox", { name: "Catalog search" }).fill("hard techno");
  await page.getByRole("button", { name: "Search live catalogs" }).click();
  await expect(page.getByText("Tagged Hard Techno by Internet Archive.")).toBeVisible();
  expect(queries[0]?.searchParams.get("kind")).toBe("genre");
  expect(queries[0]?.searchParams.get("source")).toBe("archive");
  await page.getByRole("textbox", { name: "Catalog search" }).fill("tehcno");
  await page.getByRole("button", { name: "Did you mean Techno?" }).click();
  await expect(page.getByText("Tagged Techno by Internet Archive.", { exact: true })).toBeVisible();
  expect(queries.map((query) => query.searchParams.get("q"))).toEqual(["Hard Techno", "Techno"]);
  await expect(page.getByRole("button", { name: "Industrial Hardstyle" })).toHaveCount(0);
  await page.getByRole("textbox", { name: "Catalog search" }).fill("industrial hardstyle");
  await page.getByRole("button", { name: "Search live catalogs" }).click();
  await expect(page.getByText(/No releases tagged “industrial hardstyle” turned up/)).toBeVisible();
  expect(queries.at(-1)?.searchParams.get("kind")).toBe("genre");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
