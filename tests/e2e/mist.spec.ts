import {
  clearByHover,
  expect,
  fastLift,
  holdOn,
  pasteText,
  pressOn,
  restOn,
  startReading,
  test,
} from "./helpers";

const WORD = "internationalisation";
const words = (n: number): string => Array(n).fill(WORD).join(" ");

test.beforeEach(async ({ page }) => {
  await page.goto("./");
});

test("holding the button on a word clears it @reader", async ({ page }) => {
  await fastLift(page);
  await startReading(page, words(4));
  const first = page.locator("#paras .w").first();
  await holdOn(page, first, 800);
  await expect(first).toHaveClass(/\bd\b/);
  await expect(page.locator("#r-status")).toHaveText(/^1 of 4 words/);
});

test("resting the cursor on a word clears nothing @reader", async ({
  page,
}) => {
  await fastLift(page);
  await startReading(page, words(4));
  const box = await page.locator("#paras .w").first().boundingBox();
  if (!box) throw new Error("word is not visible");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x - 5, y);
  await page.mouse.move(x, y);
  await page.waitForTimeout(800);
  await expect(page.locator(".w.d")).toHaveCount(0);
  await expect(page.locator("#r-status")).toHaveText(/^0 of 4 words/);
});

test("letting go stops the clearing @reader", async ({ page }) => {
  // The default lift is 0.6 s, so a short press leaves the word part-way.
  await startReading(page, words(4));
  const first = page.locator("#paras .w").first();
  await holdOn(page, first, 150);
  await page.waitForTimeout(900);
  await expect(page.locator(".w.d")).toHaveCount(0);
  // It did start to clear, and holding again finishes it.
  await expect(first).toHaveAttribute("style", /color-mix/);
  await holdOn(page, first, 900);
  await expect(first).toHaveClass(/\bd\b/);
});

test("the clearing follows the cursor while the button is held @reader", async ({
  page,
}) => {
  await fastLift(page);
  await startReading(page, words(4));
  const all = page.locator("#paras .w");
  await pressOn(page, all.nth(0), 500);
  const box = await all.nth(1).boundingBox();
  if (!box) throw new Error("word is not visible");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, {
    steps: 3,
  });
  await page.waitForTimeout(500);
  await page.mouse.up();
  await expect(page.locator(".w.d")).toHaveCount(2);
});

test("a quick sweep with the button held clears nothing @reader", async ({
  page,
}) => {
  await startReading(page, words(40));
  const box = await page.locator("#paras .w").first().boundingBox();
  if (!box) throw new Error("word is not visible");
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x, y);
  await page.mouse.down();
  await page.mouse.move(box.x + 400, y, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(500);
  await expect(page.locator(".w.d")).toHaveCount(0);
});

test("holding and dragging does not select the text @reader", async ({
  page,
}) => {
  await startReading(page, words(40));
  const box = await page.locator("#paras .w").first().boundingBox();
  if (!box) throw new Error("word is not visible");
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + 5, y);
  await page.mouse.down();
  await page.mouse.move(box.x + 400, y + 40, { steps: 5 });
  await page.mouse.up();
  expect(await page.evaluate(() => String(getSelection()))).toBe("");
});

test("finished status @reader", async ({ page }) => {
  await fastLift(page);
  await startReading(page, words(2));
  const all = page.locator("#paras .w");
  await holdOn(page, all.nth(0), 500);
  await holdOn(page, all.nth(1), 500);
  await expect(page.locator("#r-status")).toHaveText("Finished · all 2 words");
});

test.describe("clearing by hovering", () => {
  test.beforeEach(async ({ page }) => {
    await clearByHover(page);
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
    await page.mouse.move(1, 1);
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

  test("the text can be selected @reader", async ({ page }) => {
    await startReading(page, words(40));
    const box = await page.locator("#paras .w").first().boundingBox();
    if (!box) throw new Error("word is not visible");
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + 5, y);
    await page.mouse.down();
    await page.mouse.move(box.x + 400, y, { steps: 5 });
    await page.mouse.up();
    expect(await page.evaluate(() => String(getSelection()))).not.toBe("");
  });
});

test("changing how the mist clears takes effect at once @reader", async ({
  page,
}) => {
  await fastLift(page);
  await startReading(page, words(4));
  const all = page.locator("#paras .w");
  await page.getByRole("button", { name: "Adjust" }).click();
  // Holding is the default: resting does nothing.
  await restOn(page, all.nth(0), 600);
  await expect(page.locator(".w.d")).toHaveCount(0);
  await page.locator("#clear-hover").click();
  await restOn(page, all.nth(0), 600);
  await expect(all.nth(0)).toHaveClass(/\bd\b/);
  // And back: now only holding clears.
  await page.locator("#clear-hold").click();
  await restOn(page, all.nth(1), 600);
  await expect(page.locator(".w.d")).toHaveCount(1);
  await holdOn(page, all.nth(1), 600);
  await expect(page.locator(".w.d")).toHaveCount(2);
});
