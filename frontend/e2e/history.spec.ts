import { test, expect } from "@playwright/test";

test("Kaggle Telangana archive and historical trends", async ({ page }) => {
  test.skip(!process.env.KAGGLE_TEST, "Requires the Telangana archive");
  await page.goto("/");
  await expect(
    page.getByText("Historical data", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("₹19.16", { exact: false }).first(),
  ).toBeVisible();
  await page.getByRole("link", { name: "Explore price history" }).click();
  await expect(page.getByText(/20,501 observations/)).toBeVisible();
  await page
    .getByLabel("Market", { exact: true })
    .selectOption({ label: "Miryalguda(Rythu Bazar) · Nalgonda" });
  await expect(page.getByText(/561 observations/)).toBeVisible();
  for (const period of ["Daily", "Weekly", "Monthly"]) {
    await page.getByLabel("Interval").selectOption(period);
    await expect(page.getByText(/561 observations/)).toBeVisible();
    await expect(page.locator(".recharts-area-curve")).toBeVisible();
  }
  await page.screenshot({ path: "../.local/kaggle.png" });
});
