import {
  expect,
  fastLift,
  holdThrottle,
  longWords,
  pressOn,
  readStorage,
  releaseThrottle,
  holdOn,
  seedTexts,
  startReading,
  test,
} from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
});

test("the grip follows a drag and springs back on release @throttle", async ({
  page,
}) => {
  await startReading(page, longWords(40));
  const grip = page.locator("#throttle-grip");
  await expect(grip).toHaveAttribute("aria-valuetext", "Stopped");
  await holdThrottle(page, 0.7);
  await expect(grip).toHaveAttribute(
    "aria-valuetext",
    /^About 3\d0 words a minute$/,
  );
  await releaseThrottle(page);
  await expect(grip).toHaveAttribute("aria-valuetext", "Stopped");
  await expect(grip).toHaveAttribute("aria-valuenow", "0");
});

test("the grip springs back when released far from the bar @throttle", async ({
  page,
}) => {
  await startReading(page, longWords(40));
  await holdThrottle(page, 0.7);
  await page.mouse.move(5, 5);
  await page.mouse.up();
  await expect(page.locator("#throttle-grip")).toHaveAttribute(
    "aria-valuetext",
    "Stopped",
  );
});

test("the bar is not in the library and does not cover the end of the text @throttle", async ({
  page,
}) => {
  await expect(page.locator("#throttle")).toBeHidden();
  await startReading(page, longWords(600));
  // Opening a text scrolls to where the reader stopped, once on the next frame
  // and again when the fonts load, so scroll to the bottom until it holds.
  await expect(async () => {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const end = await page.locator("#r-end").boundingBox();
    const bar = await page.locator("#throttle").boundingBox();
    if (!end || !bar)
      throw new Error("the end of the text or the bar is hidden");
    expect(end.y + end.height).toBeLessThanOrEqual(bar.y);
  }).toPass({ timeout: 5000 });
});

test("holding the right arrow presses the throttle, but not in the title @throttle", async ({
  page,
}) => {
  await startReading(page, longWords(40));
  const grip = page.locator("#throttle-grip");
  await page.locator("#title-input").focus();
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(300);
  await expect(grip).toHaveAttribute("aria-valuetext", "Stopped");
  await page.keyboard.up("ArrowRight");
  await page.locator("#mist-box").click({ position: { x: 5, y: 5 } });
  await page.keyboard.down("ArrowRight");
  await expect(grip).not.toHaveAttribute("aria-valuetext", "Stopped");
  await page.keyboard.up("ArrowRight");
  await expect(grip).toHaveAttribute("aria-valuetext", "Stopped");
});

test("holding the grip clears words in order from the start @throttle", async ({
  page,
}) => {
  await startReading(page, longWords(60));
  await holdThrottle(page, 1);
  await expect(page.locator("#paras .w").nth(4)).toHaveClass(/\bd\b/);
  await releaseThrottle(page);
  const cleared = await page
    .locator("#paras .w")
    .evaluateAll((els) => els.map((el) => el.classList.contains("d")));
  const n = cleared.filter(Boolean).length;
  // One clear run from the first word, with no gaps.
  expect(cleared.slice(0, n).every(Boolean)).toBe(true);
  await expect(page.locator("#r-status")).toHaveText(
    new RegExp(`^${n} of 60 words`),
  );
});

test("releasing stops the clearing @throttle", async ({ page }) => {
  await startReading(page, longWords(200));
  await holdThrottle(page, 1);
  await expect(page.locator(".w.d").nth(2)).toBeVisible();
  await releaseThrottle(page);
  const n = await page.locator(".w.d").count();
  expect(n).toBeLessThan(40); // the fastest is 10 words a second
  await page.waitForTimeout(600);
  await expect(page.locator(".w.d")).toHaveCount(n);
});

test("cleared words survive a reload and the throttle carries on after them @throttle", async ({
  page,
}) => {
  await startReading(page, longWords(60));
  await holdThrottle(page, 1);
  await expect(page.locator(".w.d").nth(4)).toBeVisible();
  await releaseThrottle(page);
  const n = await page.locator(".w.d").count();
  await page.reload();
  await page.locator("#text-list .open").click();
  await expect(page.locator(".w.d")).toHaveCount(n);
  await holdThrottle(page, 1);
  await expect(page.locator("#paras .w").nth(n + 1)).toHaveClass(/\bd\b/);
  await releaseThrottle(page);
});

test("the throttle skips words already clear and stops at the end @throttle", async ({
  page,
}) => {
  await seedTexts(page, [{ id: "t1", body: longWords(6), levels: "0zz000" }]);
  await page.locator("#text-list .open").click();
  await holdThrottle(page, 1);
  await expect(page.locator(".w.d")).toHaveCount(6);
  await page.waitForTimeout(300); // still held at the end: nothing breaks
  await releaseThrottle(page);
  await expect(page.locator("#r-status")).toHaveText("Finished · all 6 words");
});

test("the page follows the clearing front @throttle", async ({ page }) => {
  await startReading(page, longWords(1500));
  await holdThrottle(page, 1);
  await expect
    .poll(() => page.evaluate(() => window.scrollY), { timeout: 30000 })
    .toBeGreaterThan(100);
  await releaseThrottle(page);
});

test("the clearing band sits at the throttle's front @throttle", async ({
  page,
}) => {
  await startReading(page, longWords(60));
  await page.getByRole("button", { name: "Adjust" }).click();
  await page.locator("#band-on").click();
  await holdThrottle(page, 0.5);
  await expect(page.locator("#lens")).toHaveClass(/\bon\b/);
  await releaseThrottle(page);
  await expect(page.locator("#lens")).not.toHaveClass(/\bon\b/);
});

test("holding on a word still clears it with the bar present @throttle", async ({
  page,
}) => {
  await fastLift(page);
  await startReading(page, longWords(4));
  const first = page.locator("#paras .w").first();
  await holdOn(page, first, 800);
  await expect(first).toHaveClass(/\bd\b/);
});

test("holding on the text clears nothing while the throttle drives @throttle", async ({
  page,
}) => {
  await fastLift(page);
  await startReading(page, longWords(60));
  await page.locator("#mist-box").click({ position: { x: 5, y: 5 } });
  await page.keyboard.down("ArrowRight");
  const ahead = page.locator("#paras .w").nth(30);
  await holdOn(page, ahead, 800);
  await expect(page.locator("#paras .w").first()).toHaveClass(/\bd\b/);
  await expect(ahead).not.toHaveClass(/\bd\b/);
  await page.keyboard.up("ArrowRight");
});

test("time on the throttle counts as reading with the button held on the text @throttle", async ({
  page,
}) => {
  const levels = "0".repeat(20) + "z" + "0".repeat(19);
  await seedTexts(page, [{ id: "t1", body: longWords(40), levels }]);
  await page.locator("#text-list .open").click();
  // Held still on a clear word, the press stops counting time after four seconds.
  await pressOn(page, page.locator("#paras .w").nth(20), 4300);
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(1800);
  await page.keyboard.up("ArrowRight");
  await page.mouse.up();
  await expect
    .poll(async () => {
      const s = await readStorage(page);
      return (JSON.parse(s["mist.v1.prog.t1"]) as { activeMs: number })
        .activeMs;
    })
    .toBeGreaterThan(5200);
});
