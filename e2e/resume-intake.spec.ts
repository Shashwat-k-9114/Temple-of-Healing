import { test, expect } from "@playwright/test";
import { signInViaMagicLink } from "./helpers/auth";

test("resumes an interrupted guided intake from the server-persisted draft", async ({ page }) => {
  const email = `e2e-resume-${Date.now()}@example.com`;
  await signInViaMagicLink(page, email);

  await page.goto("/guided");
  await page.getByPlaceholder("Your name (optional)").fill("Resuming Rani");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Better sleep" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Step 3 of 10")).toBeVisible();

  // Give the debounced server-side draft save time to land, then clear the
  // local-only draft so what comes back can only be the server-persisted one.
  await page.waitForTimeout(1200);
  await page.evaluate(() => localStorage.removeItem("temple-of-healing:intake-draft"));

  await page.goto("/dashboard");
  await page.getByRole("link", { name: "Resume" }).click();
  await expect(page).toHaveURL(/resume=/);
  await expect(page.getByText("Step 3 of 10")).toBeVisible();

  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByRole("button", { name: "Better sleep" })).toHaveAttribute("aria-pressed", "true");
});
