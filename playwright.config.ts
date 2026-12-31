import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 120_000,
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3100",
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command:
      "npx prisma db seed && ALLOW_DEV_CREDENTIALS=true NEXT_PUBLIC_ALLOW_DEV_CREDENTIALS=true NEXTAUTH_URL=http://127.0.0.1:3100 APP_URL=http://127.0.0.1:3100 npm run build && ALLOW_DEV_CREDENTIALS=true NEXT_PUBLIC_ALLOW_DEV_CREDENTIALS=true NEXTAUTH_URL=http://127.0.0.1:3100 APP_URL=http://127.0.0.1:3100 npx next start -p 3100",
    url: "http://127.0.0.1:3100",
    reuseExistingServer: false,
    timeout: 180_000,
  },
});