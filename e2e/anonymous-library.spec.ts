import { test, expect } from "@playwright/test";

test.describe("Anonymous visitor: library browse, search, filter, detail", () => {
  test("browses the full library and opens a technique detail page", async ({ page }) => {
    await page.goto("/library");
    await expect(page.getByRole("heading", { name: "The library of traditions" })).toBeVisible();
    await expect(page.getByText("67 of 67 techniques")).toBeVisible();

    await page.getByPlaceholder("Search by name, origin, or description…").fill("Reiki");
    const reikiCard = page.locator('a[href="/library/reiki"]');
    await expect(reikiCard).toBeVisible();

    await reikiCard.click();
    await expect(page).toHaveURL(/\/library\/reiki/);
    await expect(page.getByRole("heading", { name: "Reiki", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Safety and contraindications — read before proceeding" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Questions people ask" })).toBeVisible();
  });

  test("filters by category", async ({ page }) => {
    await page.goto("/library");
    await page.getByRole("tab", { name: "Mental Healing" }).click();
    await expect(page).toHaveURL(/category=mental/);
    await expect(page.getByText(/10 of 67 techniques/)).toBeVisible();
  });

  test("shows a recoverable zero-state for a search with no matches", async ({ page }) => {
    await page.goto("/library");
    await page.getByPlaceholder("Search by name, origin, or description…").fill("xyznonexistenttechnique");
    await expect(page.getByText("No techniques match these filters.")).toBeVisible();
  });

  test("does not require sign-in to browse", async ({ page }) => {
    await page.goto("/library/reiki");
    await expect(page.getByRole("link", { name: "Sign in to save this" })).toBeVisible();
    await expect(page).not.toHaveURL(/sign-in/);
  });
});
