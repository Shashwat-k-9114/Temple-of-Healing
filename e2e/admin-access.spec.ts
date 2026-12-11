import { test, expect } from "@playwright/test";
import { signInViaMagicLink, promoteToAdmin } from "./helpers/auth";

test("a non-admin user cannot reach admin routes", async ({ page }) => {
  const email = `e2e-nonadmin-${Date.now()}@example.com`;
  await signInViaMagicLink(page, email);

  await page.goto("/admin");
  await expect(page).toHaveURL("/");

  await page.goto("/admin/import");
  await expect(page).toHaveURL("/");
});

test("an admin can review content and the import validates the 67/22/10/35 split", async ({ page }) => {
  const email = `e2e-admin-${Date.now()}@example.com`;
  await signInViaMagicLink(page, email);
  promoteToAdmin(email);
  // Role changes only take effect on a fresh JWT — sign in again.
  await signInViaMagicLink(page, email);

  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Today at the temple" })).toBeVisible();
  await page.goto("/admin/wisdom");
  await expect(page.getByRole("heading", { name: "Wisdom & evidence" })).toBeVisible();
  await expect(page.getByText("Ayurveda (Doshic Balancing)")).toBeVisible();

  await page.goto("/admin/import");
  await expect(page.getByText(/67 techniques · physical 22, mental 10, emotional & spiritual 35/)).toBeVisible();
  await expect(page.getByText("PASSED", { exact: true }).first()).toBeVisible();
});
