import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 60_000,
    env: {
      // Direct-UPI e2e uses a dummy payee; the flag stays off except inside that spec.
      UPI_PAYEE_VPA: "e2e-temple@okaxis",
      UPI_PAYEE_NAME: "Temple of Healing E2E",
      // Lets the e2e suite complete magic-link sign-in without a real inbox.
      // See the sendVerificationRequest override in src/lib/auth.ts.
      E2E_WRITE_AUTH_LINK: "true",
    },
  },
});
