import { expect, test } from "@playwright/test";

test("follows a Unicode artist through the graph into a persistent vault", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("textbox", { name: "Artist, alias, release, or label" }).fill("⣾⣽⣻⢿");
  await page.getByRole("button", { name: "Search catalog" }).click();
  await page
    .getByRole("link", { name: /⣾⣽⣻⢿.*Anonymous producer/ })
    .first()
    .click();
  await page.getByRole("button", { name: "Start excavation" }).click();
  await expect(page.getByRole("status").filter({ hasText: "completed" })).toBeVisible({
    timeout: 30_000,
  });
  await page.getByRole("link", { name: "All excavations" }).click();
  await expect(page.getByRole("heading", { name: "Your excavations" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Catalog search" })).toHaveCount(0);
  const past = page.getByRole("region", { name: "Past excavations" });
  const findingCount = past.getByText(/^\d+ findings$/);
  await expect(findingCount).toBeVisible();
  const expectedFindings = Number.parseInt(await findingCount.innerText(), 10);
  await expect(past.getByRole("link", { name: "Open graph" })).toBeVisible();
  await past.getByRole("link", { name: "View findings" }).click();
  const findings = page.getByRole("region", { name: "Findings", exact: true });
  await expect(findings.getByRole("listitem")).toHaveCount(expectedFindings);
  await findings.getByRole("link", { name: "Inspect on graph" }).first().click();
  await expect(page).toHaveURL(/&edge=/);
  await expect(page.getByRole("button", { name: "Save finding" })).toBeVisible();
  await page.goBack();
  await page.getByRole("link", { name: "Open discovery graph" }).click();
  await expect(page.locator(".graph-canvas canvas").first()).toBeAttached();
  await page.getByRole("button", { name: "Table", exact: true }).click();
  const rows = page.getByRole("table").getByRole("row");
  await expect(rows).toHaveCount(15);
  for (const entity of [
    "Null Stat[ion]",
    "Gate Relay",
    "Drift Ledger",
    "Flood Channel Vol. 1",
    "Silt Index",
    "North Canal Editions",
    "Mora Circuit",
    "V̴O̴I̴D̴",
    "ＮＥＯ ＴＯＫＹＯ",
    "Glass Knife",
    "خطّ الليل",
  ]) {
    await expect(page.getByRole("cell", { name: entity, exact: true }).first()).toBeVisible();
  }
  await page.getByRole("button", { name: "alias of", exact: true }).click();
  await expect(page.getByRole("complementary", { name: "Provenance inspector" })).toContainText(
    "archived Gate Relay insert"
  );
  await page.getByRole("button", { name: "Save finding" }).click();
  await expect(page.getByText("Saved to the vault.")).toBeVisible();
  await page.getByRole("button", { name: "Save visible graph" }).click();
  await expect(page.getByText("Graph snapshot saved to the vault.")).toBeVisible();
  await page.getByRole("link", { name: "Open vault" }).click();
  await expect(page.getByRole("heading", { name: "Null Stat[ion]" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Graph snapshot/ })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Sound similarity (catalog tags)")).toBeVisible();
});

test("waits for approval before expanding and can cancel", async ({ page, request }) => {
  await page.goto("/investigate?mode=demo");
  await page.getByLabel("Autonomy").selectOption("semi_autonomous");
  await page.getByRole("button", { name: "Start excavation" }).click();
  await expect(page.getByRole("status").filter({ hasText: "awaiting approval" })).toBeVisible({
    timeout: 20_000,
  });
  const id = new URL(page.url()).searchParams.get("run");
  expect((await request.get(`/api/investigations/${id}`)).status()).toBe(404);
  await page.getByRole("link", { name: "All excavations" }).click();
  const active = page.getByRole("region", { name: "Active excavations" });
  await expect(active.getByText("awaiting approval", { exact: true })).toBeVisible();
  await active.getByRole("article").getByRole("heading", { level: 3 }).getByRole("link").click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "cancelled" })).toBeVisible();
});
