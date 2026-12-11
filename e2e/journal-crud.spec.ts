import { test, expect } from "@playwright/test";
import { signInViaMagicLink } from "./helpers/auth";

test("creates, edits, filters, exports, and deletes a journal entry linked to multiple techniques", async ({ page }) => {
  const email = `e2e-journal-${Date.now()}@example.com`;
  await signInViaMagicLink(page, email);

  await page.goto("/journal/new");
  await page.getByRole("checkbox", { name: "Reiki" }).check();
  await page.getByRole("checkbox", { name: "Acupressure" }).check();
  await page.getByLabel("Intention").fill("Wind down before bed.");
  await page.getByLabel("Notes").fill("First attempt — felt calmer afterward.");
  await page.getByRole("button", { name: "Save entry" }).click();

  // redirect() updates the URL before the new route's RSC content actually
  // swaps in; wait for something that only exists on the detail page (not on
  // /journal/new) so we're editing the real mounted entry, not the stale
  // about-to-be-replaced create-form instance.
  await expect(page).toHaveURL(/\/journal\/[a-z0-9]+/);
  await expect(page.getByRole("button", { name: "Delete entry" })).toBeVisible();
  await expect(page.getByLabel("Intention")).toHaveValue("Wind down before bed.");

  const outcomeField = page.getByLabel("Outcome");
  await outcomeField.click();
  await outcomeField.pressSequentially("Slept better than usual.");
  await expect(outcomeField).toHaveValue("Slept better than usual.");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByLabel("Outcome")).toHaveValue("Slept better than usual.");

  // Filter/search on the list page.
  await page.goto("/journal");
  await expect(page.getByText("Reiki, Acupressure")).toBeVisible();
  await page.getByPlaceholder("Search notes, intentions, or technique names…").fill("nonexistent search term");
  await page.keyboard.press("Enter");
  await expect(page.getByText("No entries match.")).toBeVisible();

  // Export.
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Export as JSON" }).click()]);
  expect(download.suggestedFilename()).toBe("temple-of-healing-journal-export.json");

  // Delete with confirmation.
  await page.goto("/journal");
  await page.getByRole("link", { name: /Reiki, Acupressure/ }).first().click();
  await page.getByRole("button", { name: "Delete entry" }).click();
  await page.getByRole("button", { name: "Yes, delete" }).click();
  await expect(page).toHaveURL(/\/journal$/);
  await expect(page.getByText("Your journal is waiting.")).toBeVisible();
});
