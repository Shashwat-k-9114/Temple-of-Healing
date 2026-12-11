import { test, expect } from "@playwright/test";
import { signInViaMagicLink, grantStaffRole, setFlag } from "./helpers/auth";

/**
 * Zero-fee direct UPI. Requires the dev server to run with UPI_PAYEE_VPA and
 * UPI_PAYEE_NAME set (playwright.config.ts does this). No money moves in the
 * test: the finance step stands in for checking the bank statement.
 */
test.describe("direct UPI checkout", () => {
  test.beforeAll(() => setFlag("payments_upi_direct", true));
  test.afterAll(() => setFlag("payments_upi_direct", false));

  test("member pays by UPI, submits the UTR, and finance confirms it", async ({ page, browser }) => {
    const utr = String(Date.now()).slice(-12).padStart(12, "4");

    await signInViaMagicLink(page, `e2e-upi-${Date.now()}@example.com`);
    await page.goto("/membership");
    await page.getByRole("button", { name: "Choose monthly" }).first().click();
    await page.waitForURL(/\/checkout\//, { timeout: 30_000 });

    await expect(page.getByRole("img", { name: /UPI QR code to pay ₹299/ })).toBeVisible();
    const payLink = page.getByRole("link", { name: "Open my UPI app" });
    await expect(payLink).toHaveAttribute("href", /^upi:\/\/pay\?pa=e2e-temple%40okaxis&pn=Temple%20of%20Healing%20E2E&am=299\.00&cu=INR&tr=TOH/);
    await expect(page.getByText("e2e-temple@okaxis")).toBeVisible();

    // Passes the browser's pattern check (12 characters) but has only 10 digits: the server must refuse it.
    await page.getByLabel("UPI transaction ID (UTR)").fill("1234 5678 90");
    await page.getByRole("button", { name: "I've paid" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "12-digit" })).toBeVisible();

    await page.getByLabel("UPI transaction ID (UTR)").fill(utr);
    await page.getByRole("button", { name: "I've paid" }).click();
    // The page re-renders into its "checking" state straight away, and stays there on reload.
    await expect(page.getByText("We're checking your payment")).toBeVisible();
    await expect(page.getByText(`You told us UTR ${utr}`)).toBeVisible();
    await page.reload();
    await expect(page.getByText("We're checking your payment")).toBeVisible();

    const finance = await browser.newContext();
    const fp = await finance.newPage();
    const financeEmail = `e2e-finance-${Date.now()}@example.com`;
    await signInViaMagicLink(fp, financeEmail);
    grantStaffRole(financeEmail, "FINANCE");
    await fp.goto("/admin/finance/upi");
    const row = fp.getByRole("row", { name: new RegExp(utr) });
    await expect(row).toBeVisible();
    await row.getByLabel("Verification note").fill("e2e statement line");
    await row.getByRole("button", { name: "Matched — confirm" }).click();
    // The row leaves the queue and appears under "Recently decided" as paid.
    const decided = fp.getByRole("row", { name: new RegExp(`paid.*${utr}`) });
    await expect(decided).toBeVisible();
    await expect(decided).toContainText("e2e statement line");
    await finance.close();

    await page.goto("/membership");
    await expect(page.getByText("Your plan").first()).toBeVisible();
  });
});
