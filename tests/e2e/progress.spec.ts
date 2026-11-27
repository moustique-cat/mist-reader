import {
  expect,
  fastLift,
  readStorage,
  restOn,
  startReading,
  test,
} from "./helpers";

const WORD = "internationalisation";
const words = (n: number): string => Array(n).fill(WORD).join(" ");

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await fastLift(page);
});

test("progress survives a reload @reader", async ({ page }) => {
  await startReading(page, words(10));
  const all = page.locator("#paras .w");
  await restOn(page, all.nth(0), 500);
  await restOn(page, all.nth(1), 500);
  await expect(page.locator(".w.d")).toHaveCount(2);
  await page.getByRole("button", { name: "← Your texts" }).click();
  await page.reload();
  await expect(page.locator(".t-meta")).toContainText("20% read");
  await page.locator("#text-list .open").click();
  await expect(page.locator(".w.d")).toHaveCount(2);
  await expect(page.locator("#marker")).toBeVisible();
  await expect(page.locator("#marker")).toHaveText("You stopped here");
});

test("closing right after clearing keeps progress @reader", async ({
  page,
}) => {
  await startReading(page, words(10));
  await restOn(page, page.locator("#paras .w").first(), 500);
  // Reload well inside the 1 s save timer: only the pagehide flush can save.
  await page.reload();
  const storage = await readStorage(page);
  const key = Object.keys(storage).find((k) => k.startsWith("mist.v1.prog."));
  expect(key).toBeDefined();
  expect(JSON.parse(storage[key as string]).levels.startsWith("z")).toBe(true);
});

test("saved progress has the documented shape @reader", async ({ page }) => {
  await startReading(page, words(10));
  await restOn(page, page.locator("#paras .w").first(), 500);
  await page.getByRole("button", { name: "← Your texts" }).click();
  const storage = await readStorage(page);
  const key = Object.keys(storage).find((k) => k.startsWith("mist.v1.prog."));
  expect(key).toBeDefined();
  const prog = JSON.parse(storage[key as string]);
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
  expect(prog.levels).toHaveLength(prog.wordCount);
});
