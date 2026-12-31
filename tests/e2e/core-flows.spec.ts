import { test, expect } from "@playwright/test";

test.describe("Phase 1 core flows", () => {
  test("login, navigate production calendar review", async ({ page }) => {
    await page.goto("/en/login");
    await page.getByLabel(/email/i).fill("owner@example.test");
    const pwd = page.getByLabel(/password/i);
    if (await pwd.isVisible()) {
      await pwd.fill("password123");
    }
    await page.getByRole("button", { name: /sign in/i }).click();
    await page.waitForURL(/\/en\/overview/, { timeout: 60_000 });

    await page.goto("/en/calendar");
    await expect(page.getByRole("heading", { name: "Calendar", exact: true })).toBeVisible();

    await page.goto("/en/production");
    await expect(page.getByText(/Render queue/i)).toBeVisible();

    await page.goto("/en/review");
    await expect(page.getByRole("heading", { name: "Review", exact: true })).toBeVisible();

    await page.goto("/en/review/MW-2027-001");
    await expect(page.locator("video")).toBeVisible({ timeout: 15_000 });

    await page.goto("/en/videos/MW-2027-001");
    await expect(page.getByText(/Scene spec/i)).toBeVisible();
    await expect(page.getByText(/Beat sheet/i)).toBeVisible();
  });
});