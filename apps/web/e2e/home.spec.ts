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
