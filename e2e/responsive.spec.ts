import { test, expect, devices } from "@playwright/test";

const VIEWPORTS = {
  "mobile-small": { width: 320, height: 720 },
  mobile: { width: 375, height: 812 },
  tablet: { width: 768, height: 1024 },
  laptop: { width: 1280, height: 800 },
  desktop: { width: 1920, height: 1080 },
};

for (const [name, viewport] of Object.entries(VIEWPORTS)) {
  test(`home and library render without horizontal overflow at ${name} (${viewport.width}x${viewport.height})`, async ({ browser }) => {
    const context = await browser.newContext({ viewport, ...(name === "mobile" ? { ...devices["iPhone 13"], viewport } : {}) });
    const page = await context.newPage();

    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.screenshot({ path: `e2e/screenshots/${name}-home.png`, fullPage: true });
    let overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
    expect(overflow, `home page should not overflow horizontally at ${name}`).toBe(false);

    await page.goto("/library");
    await expect(page.getByRole("heading", { name: "Technique Library" })).toBeVisible();
    await page.screenshot({ path: `e2e/screenshots/${name}-library.png`, fullPage: true });
    overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
    expect(overflow, `library page should not overflow horizontally at ${name}`).toBe(false);

    await page.goto("/library/reiki");
    await expect(page.getByRole("heading", { name: "Reiki", exact: true })).toBeVisible();
    await page.screenshot({ path: `e2e/screenshots/${name}-detail.png`, fullPage: true });
    overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
    expect(overflow, `technique detail page should not overflow horizontally at ${name}`).toBe(false);

    await context.close();
  });
}

test("mobile hamburger menu opens and navigates", async ({ browser }) => {
  const context = await browser.newContext({ viewport: VIEWPORTS.mobile });
  const page = await context.newPage();

  await page.goto("/");
  const menuButton = page.getByRole("button", { name: "Open menu" });
  await expect(menuButton).toBeVisible();
  await menuButton.click();
  const mobileNav = page.getByRole("navigation", { name: "Primary" });
  await expect(mobileNav.getByRole("link", { name: "Guided Discovery" })).toBeVisible();
  await expect(mobileNav.getByRole("link", { name: "Library" })).toBeVisible();

  await Promise.all([page.waitForURL(/\/library$/), mobileNav.getByRole("link", { name: "Library" }).click()]);

  await context.close();
});
