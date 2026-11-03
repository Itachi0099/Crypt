import { expect, test } from "@playwright/test";

test("has title and displays demo badge", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/CRYPT/);
  await expect(page.getByText("EXCAVATION DASHBOARD")).toBeVisible();
  await expect(page.getByLabel("Simulated Demo Data").first()).toBeVisible();
});
