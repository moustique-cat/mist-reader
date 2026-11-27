import {
  expect,
  fastLift,
  leaveText,
  pasteText,
  restOn,
  startReading,
  test,
} from "./helpers";

const WORD = "internationalisation";
const words = (n: number): string => Array(n).fill(WORD).join(" ");

test.beforeEach(async ({ page }) => {
  await page.goto("./");
});

test("resting on a word clears it @reader", async ({ page }) => {
  await fastLift(page);
  await startReading(page, words(4));
  const first = page.locator("#paras .w").first();
  await restOn(page, first, 800);
  await expect(first).toHaveClass(/\bd\b/);
  await expect(page.locator("#r-status")).toHaveText(/^1 of 4 words/);
});

test("a quick sweep clears nothing @reader", async ({ page }) => {
  await startReading(page, words(40));
  const box = await page.locator("#paras .w").first().boundingBox();
  if (!box) throw new Error("word is not visible");
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x, y);
  await page.mouse.move(box.x + 400, y, { steps: 5 });
  await leaveText(page);
  await page.waitForTimeout(500);
  await expect(page.locator(".w.d")).toHaveCount(0);
});

test("nothing clears before the pointer moves @reader", async ({ page }) => {
  await fastLift(page);
  await pasteText(page, words(10));
  // Park the pointer where the text will appear, then open without moving it.
  await page.mouse.move(400, 250);
  await page.locator("#paste-box").press("Control+Enter");
  await expect(page.locator("#reader")).toBeVisible();
  // Precondition: a word really sits under the parked pointer.
  const boxes = await page.locator("#paras .w").evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height };
    }),
  );
  expect(
    boxes.some(
      (b) => 400 >= b.x && 400 <= b.x + b.w && 250 >= b.y && 250 <= b.y + b.h,
    ),
  ).toBe(true);
  await page.waitForTimeout(800);
  await expect(page.locator(".w.d")).toHaveCount(0);
});

test("finished status @reader", async ({ page }) => {
  await fastLift(page);
  await startReading(page, words(2));
  const all = page.locator("#paras .w");
  await restOn(page, all.nth(0), 500);
  await restOn(page, all.nth(1), 500);
  await expect(page.locator("#r-status")).toHaveText("Finished · all 2 words");
});
