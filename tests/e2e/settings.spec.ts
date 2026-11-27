import { expect, readStorage, startReading, test } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
});

test("defaults @reader", async ({ page }) => {
  await startReading(page, "one two three");
  await page.getByRole("button", { name: "Adjust" }).click();
  await expect(page.locator("#lift-v")).toHaveText("0.6 s");
  await expect(page.locator("#zone-medium")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("#band-on")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("settings persist @reader", async ({ page }) => {
  await startReading(page, "one two three");
  await page.getByRole("button", { name: "Adjust" }).click();
  await page.locator("#lift").fill("0.9");
  await page.locator("#zone-wide").click();
  await page.locator("#band-off").click();
  await page.reload();
  await expect(page.locator("#lift-v")).toHaveText("0.9 s");
  await expect(page.locator("#zone-wide")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("#band-off")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const storage = await readStorage(page);
  expect(storage["mist.set.lift"]).toBe("0.9");
  expect(storage["mist.set.zone"]).toBe("wide");
  expect(storage["mist.set.band"]).toBe("off");
});

test("invalid stored settings fall back @reader", async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem("mist.set.lift", "7");
    localStorage.setItem("mist.set.zone", "huge");
  });
  await page.reload();
  await expect(page.locator("#lift-v")).toHaveText("0.6 s");
  await expect(page.locator("#zone-medium")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});
