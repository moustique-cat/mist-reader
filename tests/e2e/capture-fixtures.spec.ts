import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, fastLift, readStorage, restOn, test } from "./helpers";

// One-off: run against the original page to regenerate tests/fixtures.
test.skip(
  process.env.CAPTURE_FIXTURES !== "1",
  "set CAPTURE_FIXTURES=1 to regenerate the fixtures",
);

const FIXTURES = resolve(process.cwd(), "tests/fixtures");

test("capture legacy fixtures @reader", async ({ page }) => {
  await page.goto("./");
  await fastLift(page);

  await page.locator("#sample-btn").click();
  const words = page.locator("#paras .w");
  for (let i = 0; i < 3; i++) await restOn(page, words.nth(i), 500);
  await expect(page.locator(".w.d")).toHaveCount(3);
  await page.locator("#title-input").fill("Fog notes");
  await page.locator("#title-input").press("Enter");
  await page.getByRole("button", { name: "← Your texts" }).click();

  await page
    .locator("#paste-box")
    .fill("Line one\r\nline two\n\nSecond   paragraph\there");
  await page.locator("#paste-box").dispatchEvent("input");
  await page.getByRole("button", { name: "Start reading" }).click();
  // Short words: one rest may clear a neighbour too, so only require "some".
  await page.getByRole("button", { name: "Adjust" }).click();
  await page.locator("#zone-narrow").click();
  await restOn(page, page.locator("#paras .w").first(), 500);
  await expect(page.locator(".w.d")).not.toHaveCount(0);
  await page.locator("#reset-btn").click();
  await page.locator("#reset-yes").click();
  await expect(page.locator(".w.d")).toHaveCount(0);
  await restOn(page, page.locator("#paras .w").first(), 500);
  await expect(page.locator(".w.d")).not.toHaveCount(0);

  await page.locator("#lift").fill("0.9");
  await page.locator("#zone-wide").click();
  await page.locator("#band-off").click();
  await page.getByRole("button", { name: "← Your texts" }).click();

  writeFileSync(
    resolve(FIXTURES, "legacy-storage.json"),
    JSON.stringify(await readStorage(page), null, 2) + "\n",
  );

  const dl = page.waitForEvent("download");
  await page.locator("#backup-btn").click();
  await (await dl).saveAs(resolve(FIXTURES, "legacy-backup.json"));
});
