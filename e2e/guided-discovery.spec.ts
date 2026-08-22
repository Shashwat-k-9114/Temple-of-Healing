import { test, expect } from "@playwright/test";
import { signInViaMagicLink } from "./helpers/auth";

test("signed-in user completes typed guided discovery, reviews answers, gets explainable recommendations, and saves one", async ({
  page,
}) => {
  const email = `e2e-guided-${Date.now()}@example.com`;
  await signInViaMagicLink(page, email);
  await expect(page).toHaveURL(/dashboard/);

  await page.goto("/guided");
  await expect(page.getByText("Step 1 of 10")).toBeVisible();

  // Step 1: name (optional) — skip.
  await page.getByRole("button", { name: "Skip" }).click();

  // Step 2: goals (required) — pick one, then continue.
  await expect(page.getByText("Step 2 of 10")).toBeVisible();
  await page.getByRole("button", { name: "Stress relief" }).click();
  await page.getByRole("button", { name: "Continue" }).click();

  // Steps 3-10: all optional, skip through to review.
  for (let i = 0; i < 8; i++) {
    await page.getByRole("button", { name: "Skip" }).click();
  }

  await expect(page.getByRole("heading", { name: "Review your answers" })).toBeVisible();
  await expect(page.getByText("Stress relief")).toBeVisible();

  await page.getByRole("button", { name: "See my recommendations" }).click();
  await expect(page).toHaveURL(/\/recommendations\//);
  await expect(page.getByRole("heading", { name: "Techniques that may fit what you're looking for" })).toBeVisible();

  const firstCard = page.locator("ol > li").first();
  await expect(firstCard.getByText("Why this may fit")).toBeVisible();
  await firstCard.getByRole("button", { name: "Save to my path" }).click();
  await expect(firstCard.getByRole("combobox")).toBeVisible();

  await page.goto("/dashboard");
  const plannedStat = page
    .locator("div")
    .filter({ hasText: /planned/i })
    .filter({ hasText: "1" });
  await expect(plannedStat.first()).toBeVisible();
});

test("guided discovery flags emergency language without blocking navigation", async ({ page }) => {
  const email = `e2e-emergency-${Date.now()}@example.com`;
  await signInViaMagicLink(page, email);

  await page.goto("/guided");
  await page.getByRole("button", { name: "Skip" }).click();
  await page.getByRole("button", { name: "Stress relief" }).click();
  await page.getByRole("button", { name: "Continue" }).click();

  await page.getByPlaceholder("Optional — say as much or as little as you'd like.").fill("I have chest pain and can't breathe");
  await expect(page.getByRole("alert").filter({ hasText: "urgent attention" })).toBeVisible();

  // Still able to continue exploring.
  await page.getByRole("button", { name: "Skip" }).click();
  await expect(page.getByText("Step 4 of 10")).toBeVisible();
});
