import { test, expect } from "@playwright/test";
test("dashboard and farmer journey on demo database", async ({ page }) => {
  test.skip(!!process.env.KAGGLE_TEST, "Requires demo fixtures");
  await page.goto("/");
  await expect(page.getByText("Demo data")).toBeVisible();
  await expect(page.getByText("Latest recorded prices")).toBeVisible();
  await page.waitForSelector(".recharts-area-curve");
  await page.screenshot({ path: "../.local/desktop.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "../.local/mobile.png" });
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.getByText("Find best market", { exact: true }).last().click();
  await page.getByText("Create a farmer account").click();
  const email = "e2e-" + Date.now() + "@example.org";
  for (const [k, v] of Object.entries({
    name: "Test",
    email,
    password: crypto.randomUUID(),
    phone: "9000000000",
    village: "Nalgonda",
    district: "Nalgonda",
    state: "Telangana",
    pincode: "508001",
  }))
    await page.locator("input[name=" + k + "]").fill(v);
  await page.getByRole("button", { name: "Register" }).click();
  await page.getByRole("button", { name: "Analyze markets" }).click();
  await expect(page.getByText("Top return")).toBeVisible();
  await page.getByText("Compare side by side").click();
  await expect(page.locator("thead th")).toHaveCount(6);
  await page.goto("/history");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.locator("tbody a").click();
  await expect(page.getByText("Top return")).toBeVisible();
});
