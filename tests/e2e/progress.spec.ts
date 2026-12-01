import {
  backToLibrary,
  expect,
  fastLift,
  holdOn,
  longWords,
  openText,
  pressOn,
  savedProgress,
  startReading,
  test,
} from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await fastLift(page);
});

test("progress survives a reload", async ({ page }) => {
  await startReading(page, longWords(10));
  const all = page.locator("#paras .w");
  await holdOn(page, all.nth(0), 500);
  await holdOn(page, all.nth(1), 500);
  await expect(page.locator(".w.d")).toHaveCount(2);
  await backToLibrary(page);
  await page.reload();
  await expect(page.locator(".t-meta")).toContainText("20% read");
  await openText(page);
  await expect(page.locator(".w.d")).toHaveCount(2);
  // No "You stopped here" label over the text.
  await expect(page.getByText("You stopped here")).toHaveCount(0);
});

test("closing right after clearing keeps progress", async ({ page }) => {
  await startReading(page, longWords(10));
  // The button stays down, so letting go does not save. Reload well inside
  // the 1 s save timer: only the pagehide flush can save.
  await pressOn(page, page.locator("#paras .w").first(), 500);
  await page.reload();
  const prog = await savedProgress(page);
  expect(prog.levels).toMatch(/^z/);
});

test("saved progress has the documented shape", async ({ page }) => {
  await startReading(page, longWords(10));
  await holdOn(page, page.locator("#paras .w").first(), 500);
  await backToLibrary(page);
  const prog = await savedProgress(page);
  expect(Object.keys(prog).sort()).toEqual(
    [
      "gen",
      "levels",
      "cleared",
      "lastWord",
      "activeMs",
      "wordCount",
      "updatedAt",
    ].sort(),
  );
  expect(prog.levels).toMatch(/^[0-9a-z]*$/);
  expect(prog.levels).toHaveLength(prog.wordCount as number);
});
