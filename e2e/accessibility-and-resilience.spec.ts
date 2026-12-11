import { test, expect } from "@playwright/test";

test("core browsing works with keyboard only", async ({ page }) => {
  await page.goto("/");
  await page.locator('main a[href="/library"]').first().focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/library/);

  const search = page.getByPlaceholder("Search by name, origin, or description…");
  await search.focus();
  await page.keyboard.type("Reiki");
  await expect(page.locator('main a[href="/library/reiki"]').first()).toBeVisible();

  const firstCardLink = page.locator("main a[href^='/library/']").first();
  await firstCardLink.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/library\/[a-z0-9-]+$/);
});

test("respects prefers-reduced-motion without breaking layout", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const transitionDuration = await page
    .locator("h1")
    .first()
    .evaluate((el) => getComputedStyle(el).transitionDuration);
  const seconds = parseFloat(transitionDuration);
  expect(seconds).toBeLessThanOrEqual(0.001);
});

test("the guided flow works with no MediaRecorder/getUserMedia support in the browser", async ({ page }) => {
  await page.addInitScript(() => {
    // @ts-expect-error simulate a browser without media capture APIs
    delete window.MediaRecorder;
    if (navigator.mediaDevices) {
      // @ts-expect-error simulate getUserMedia being unavailable
      delete navigator.mediaDevices.getUserMedia;
    }
  });
  await page.goto("/guided");
  await expect(page.getByText("Step 1 of 10")).toBeVisible();
  await page.getByRole("button", { name: "Skip" }).click();
  await expect(page.getByText("Step 2 of 10")).toBeVisible();
});
