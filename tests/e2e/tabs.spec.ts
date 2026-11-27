import {
  expect,
  fastLift,
  leaveText,
  longWords,
  restOn,
  startReading,
  test,
} from "./helpers";
import type { Page } from "@playwright/test";

async function openSecondTab(page: Page): Promise<Page> {
  const other = await page.context().newPage();
  await other.goto("./");
  await other.locator("#text-list .open").click();
  await expect(other.locator("#paras .w")).toHaveCount(10);
  return other;
}

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await fastLift(page);
});

test("progress in one tab shows in the other @reader", async ({ page }) => {
  await startReading(page, longWords(10));
  await page.getByRole("button", { name: "← Your texts" }).click();
  await page.locator("#text-list .open").click();
  const other = await openSecondTab(page);
  await restOn(page, page.locator("#paras .w").nth(0), 500);
  await expect(page.locator(".w.d")).toHaveCount(1);
  await leaveText(page);
  await expect(other.locator("#paras .w").nth(0)).toHaveClass(/\bd\b/, {
    timeout: 3000,
  });
});

test("start over in one tab wins @reader", async ({ page }) => {
  await startReading(page, longWords(10));
  const all = page.locator("#paras .w");
  await restOn(page, all.nth(0), 500);
  await restOn(page, all.nth(1), 500);
  await expect(page.locator(".w.d")).toHaveCount(2);
  await leaveText(page);
  // Back and open again so the first save is certainly on disk.
  await page.getByRole("button", { name: "← Your texts" }).click();
  await page.locator("#text-list .open").click();
  await expect(page.locator(".w.d")).toHaveCount(2);

  const other = await openSecondTab(page);
  await expect(other.locator(".w.d")).toHaveCount(2);
  await other.getByRole("button", { name: "Adjust" }).click();
  await other.locator("#reset-btn").click();
  await other.locator("#reset-yes").click();
  await expect(other.locator(".w.d")).toHaveCount(0);

  await expect(page.locator(".w.d")).toHaveCount(0, { timeout: 3000 });
  await page.getByRole("button", { name: "← Your texts" }).click();
  await page.locator("#text-list .open").click();
  await expect(page.locator(".w.d")).toHaveCount(0);
});
