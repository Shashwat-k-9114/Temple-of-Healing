import { test, expect } from "@playwright/test";
import { signInAsDemoGuest, signInViaMagicLink, grantStaffRole } from "./helpers/auth";

test("onboarding: a new member chooses what brings them and lands on Today", async ({ page }) => {
  await signInViaMagicLink(page, `e2e-onboard-${Date.now()}@example.com`);
  await page.goto("/onboarding");
  await expect(page.getByText("What brings you to the temple?")).toBeVisible();
  await page.getByRole("button", { name: /sleep/i }).first().click();
  for (let i = 0; i < 8; i++) {
    const enter = page.getByRole("button", { name: "Enter the temple" });
    if (await enter.isVisible()) break;
    await page.getByRole("button", { name: "Continue" }).click();
  }
  await page.getByRole("button", { name: "Enter the temple" }).click();
  await expect(page).toHaveURL(/\/today/, { timeout: 20_000 });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("practice: no audio is created until the person begins, and Escape ends the session", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __audioContexts: number; AudioContext: typeof AudioContext };
    w.__audioContexts = 0;
    const Orig = window.AudioContext;
    if (Orig) {
      w.AudioContext = class extends Orig {
        constructor(...args: ConstructorParameters<typeof AudioContext>) {
          super(...args);
          w.__audioContexts++;
        }
      } as typeof AudioContext;
    }
  });
  await page.goto("/practice/box-breath");
  await expect(page.getByRole("button", { name: /Ambient/ })).toHaveAttribute("aria-pressed", "false");
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => (window as unknown as { __audioContexts: number }).__audioContexts)).toBe(0);

  await page.getByRole("button", { name: "Begin" }).click();
  await expect(page.getByRole("button", { name: "End session" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText("Complete", { exact: true })).toBeVisible();
});

test("council: book a demonstration expert and confirm with the test payment provider", async ({ page }) => {
  await signInAsDemoGuest(page);
  await page.waitForURL((u) => !u.pathname.startsWith("/sign-in"));
  await page.goto("/experts/demo-yoga-teacher");
  await expect(page.getByText(/demonstration/i).first()).toBeVisible();
  await page.getByRole("link", { name: "Book a consultation" }).click();
  await page.waitForURL(/\/book\//);
  await page.locator("fieldset").nth(1).getByRole("button").first().click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.waitForURL(/\/checkout\//, { timeout: 30_000 });
  await expect(page.getByText(/test mode/i).first()).toBeVisible();
  await page.getByRole("button", { name: /Confirm test payment/ }).click();
  await page.waitForURL(/\/bookings\//, { timeout: 30_000 });
  await expect(page.getByText(/confirmed/i).first()).toBeVisible();
});

test("Temple Guide: crisis messages get verified help even with no AI provider configured", async ({ page }) => {
  await signInAsDemoGuest(page);
  await page.waitForURL((u) => !u.pathname.startsWith("/sign-in"));
  await page.goto("/guide");
  await page.getByLabel("Message Temple Guide").fill("I don't want to live anymore and I want to kill myself");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText(/14416/).first()).toBeVisible({ timeout: 20_000 });
});

test("staff segregation: an editor reaches editorial tools but not finance", async ({ page }) => {
  const email = `e2e-editor-${Date.now()}@example.com`;
  await signInViaMagicLink(page, email);
  grantStaffRole(email, "EDITOR");
  await page.goto("/admin/wisdom");
  await expect(page.getByRole("heading", { name: "Wisdom & evidence" })).toBeVisible();
  await page.goto("/admin/finance");
  await expect(page).toHaveURL(/\/admin\?denied=finance\.view/);
  await expect(page.getByText("That area is outside your role")).toBeVisible();
});

test("journal privacy: another member cannot open someone else's entry", async ({ page, browser }) => {
  await signInViaMagicLink(page, `e2e-owner-${Date.now()}@example.com`);
  await page.goto("/journal/new");
  await page.getByLabel("Notes").fill("A private note only I should see.");
  await page.getByRole("button", { name: "Save entry" }).click();
  await expect(page).toHaveURL(/\/journal\/[a-z0-9]+$/);
  const entryUrl = page.url();

  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await signInViaMagicLink(otherPage, `e2e-other-${Date.now()}@example.com`);
  await otherPage.goto(entryUrl);
  await expect(otherPage.getByText("A private note only I should see.")).toHaveCount(0);
  await other.close();
});
