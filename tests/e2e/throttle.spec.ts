import {
  expect,
  holdThrottle,
  longWords,
  releaseThrottle,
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
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const end = await page.locator("#r-end").boundingBox();
  const bar = await page.locator("#throttle").boundingBox();
  if (!end || !bar) throw new Error("the end of the text or the bar is hidden");
  expect(end.y + end.height).toBeLessThanOrEqual(bar.y);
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
