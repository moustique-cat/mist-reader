import {
  expect,
  fastLift,
  longWords,
  readStorage,
  holdOn,
  seedTexts,
  startReading,
  test,
} from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
});

test("start over and undo", async ({ page }) => {
  await fastLift(page);
  await startReading(page, longWords(10));
  const all = page.locator("#paras .w");
  await holdOn(page, all.nth(0), 500);
  await holdOn(page, all.nth(1), 500);
  await expect(page.locator(".w.d")).toHaveCount(2);
  await page.getByRole("button", { name: "Adjust" }).click();
  await page.locator("#reset-btn").click();
  await page.locator("#reset-yes").click();
  await expect(page.locator(".w.d")).toHaveCount(0);
  await expect(page.locator("#r-undo-msg")).toHaveText(
    "The mist is back over the whole text.",
  );
  await page.locator("#r-undo-btn").click();
  await expect(page.locator(".w.d")).toHaveCount(2);
  await page.getByRole("button", { name: "← Your texts" }).click();
  const storage = await readStorage(page);
  const key = Object.keys(storage).find((k) => k.startsWith("mist.v1.prog."));
  expect(key).toBeDefined();
  expect(JSON.parse(storage[key as string]).gen).toBe(3);
});

async function seedTwo(page: import("@playwright/test").Page): Promise<void> {
  await seedTexts(page, [
    { id: "a", body: "alpha one two", title: "Alpha" },
    { id: "b", body: "beta three four", title: "Beta" },
  ]);
  await expect(page.locator("#text-list li")).toHaveCount(2);
}

test("delete and undo", async ({ page }) => {
  await seedTwo(page);
  const alpha = page.locator("#text-list li", { hasText: "Alpha" });
  await alpha.getByRole("button", { name: "Delete Alpha" }).click();
  await alpha.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.locator("#text-list li")).toHaveCount(1);
  await expect(page.locator("#undo-msg")).toHaveText("Deleted “Alpha”.");
  await page.locator("#undo-btn").click();
  await expect(page.locator("#text-list li")).toHaveCount(2);
});

test("delete asks first and can be cancelled", async ({ page }) => {
  await seedTwo(page);
  const alpha = page.locator("#text-list li", { hasText: "Alpha" });
  await alpha.getByRole("button", { name: "Delete Alpha" }).click();
  await expect(alpha).toContainText("Delete this text?");
  await expect(alpha.getByRole("button", { name: "Delete Alpha" })).toHaveCount(
    0,
  );
  await alpha.getByRole("button", { name: "Cancel" }).click();
  await expect(page.locator("#text-list li")).toHaveCount(2);
  await expect(page.locator("#undo-bar")).toBeHidden();
});
