import { test, expect } from "@playwright/test";
import { signInViaMagicLink } from "./helpers/auth";

test("uploads and deletes an optional private media asset with consent and validation", async ({ page }) => {
  const email = `e2e-media-${Date.now()}@example.com`;
  await signInViaMagicLink(page, email);

  await page.goto("/readings");

  const faceSection = page.locator("section").filter({ hasText: "Face reference" });
  const uploadButton = faceSection.getByRole("button", { name: /Upload face reference/i });
  await expect(uploadButton).toBeDisabled();

  await faceSection.locator('input[type="file"]').setInputFiles({
    name: "test-face.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      "base64"
    ),
  });
  await faceSection.getByRole("checkbox").check();
  await expect(uploadButton).toBeEnabled();
  await uploadButton.click();

  await expect(faceSection.getByRole("button", { name: "Delete" })).toBeVisible();

  await faceSection.getByRole("button", { name: "Delete" }).click();
  await expect(faceSection.getByRole("button", { name: "Delete" })).not.toBeVisible();
});
