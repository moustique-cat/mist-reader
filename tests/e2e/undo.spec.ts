import {
  backToLibrary,
  deleteText,
  expect,
  fastLift,
  holdOn,
  longWords,
  savedProgress,
  seedAlphaAndBeta,
  startOver,
  startReading,
  test,
} from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
});

test("start over can be undone", async ({ page }) => {
  await fastLift(page);
  await startReading(page, longWords(10));
  const all = page.locator("#paras .w");
  await holdOn(page, all.nth(0), 500);
  await holdOn(page, all.nth(1), 500);
  await expect(page.locator(".w.d")).toHaveCount(2);
  await startOver(page);
  await expect(page.locator(".w.d")).toHaveCount(0);
  await expect(page.locator("#r-undo-msg")).toHaveText(
    "The mist is back over the whole text.",
  );
  await page.locator("#r-undo-btn").click();
  await expect(page.locator(".w.d")).toHaveCount(2);
  await backToLibrary(page);
  expect((await savedProgress(page)).gen).toBe(3);
});

test("deleting a text can be undone", async ({ page }) => {
  await seedAlphaAndBeta(page);
  await deleteText(page, "Alpha");
  await expect(page.locator("#text-list li")).toHaveCount(1);
  await expect(page.locator("#undo-msg")).toHaveText("Deleted “Alpha”.");
  await page.locator("#undo-btn").click();
  await expect(page.locator("#text-list li")).toHaveCount(2);
});

test("delete asks first and can be cancelled", async ({ page }) => {
  await seedAlphaAndBeta(page);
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
