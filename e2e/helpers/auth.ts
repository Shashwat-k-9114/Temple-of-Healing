import { execSync } from "node:child_process";
import { readFileSync, existsSync, unlinkSync } from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";

const LINK_FILE = path.join(process.cwd(), ".e2e-auth-link.json");

async function waitForAuthLink(email: string, timeoutMs = 10_000): Promise<string> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (existsSync(LINK_FILE)) {
      const { identifier, url } = JSON.parse(readFileSync(LINK_FILE, "utf-8"));
      if (identifier === email) return url;
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for magic-link auth file for ${email}`);
}

/** Signs in as `email` via the demo magic-link flow (no real inbox needed). */
export async function signInViaMagicLink(page: Page, email: string): Promise<void> {
  if (existsSync(LINK_FILE)) unlinkSync(LINK_FILE);
  await page.goto("/sign-in");
  await page.getByPlaceholder("you@example.com").fill(email);
  await page.getByRole("button", { name: "Send me a sign-in link" }).click();
  const url = await waitForAuthLink(email);
  await page.goto(url);
}

export async function signInAsDemoGuest(page: Page): Promise<void> {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Continue as demo guest" }).click();
}

/** Out-of-band operator action, exercised the same way a real operator would run it. */
export function promoteToAdmin(email: string): void {
  execSync(`npx tsx scripts/promote-admin.ts ${email}`, { cwd: process.cwd(), stdio: "pipe" });
}

export function grantStaffRole(email: string, role: string): void {
  execSync(`npx tsx scripts/grant-staff-role.ts ${email} ${role}`, { cwd: process.cwd(), stdio: "pipe" });
}

export function setFlag(key: string, on: boolean): void {
  execSync(`npx tsx scripts/set-flag.ts ${key} ${on ? "on" : "off"}`, { cwd: process.cwd(), stdio: "pipe" });
}
