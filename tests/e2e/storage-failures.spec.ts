import {
  expect,
  fastLift,
  longWords,
  holdOn,
  seedTexts,
  startReading,
  test,
} from "./helpers";

test("blocked storage warns but reading works @reader", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = function () {
      throw new DOMException("blocked", "SecurityError");
    };
  });
  await page.goto("./");
  await expect(page.locator("#note")).toHaveText(
    "This browser isn’t letting the page save anything, so texts and progress will be lost when you close it. A private window or blocked site data can cause this.",
  );
  // fastLift would need setItem, so set the lift through the page's own UI.
  await startReading(page, longWords(10));
  await page.getByRole("button", { name: "Adjust" }).click();
  await page.locator("#lift").fill("0.2");
  await holdOn(page, page.locator("#paras .w").first(), 500);
  await expect(page.locator(".w.d")).toHaveCount(1);
});

test("full storage on first save @reader", async ({ page }) => {
  await page.goto("./");
  await fastLift(page);
  await page.addInitScript(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key.startsWith("mist.v1.body."))
        throw new DOMException("full", "QuotaExceededError");
      return real.call(this, key, value);
    };
  });
  await page.reload();
  await startReading(page, longWords(10));
  await expect(page.locator("#r-note")).toHaveText(
    "This text isn’t saved. The browser’s storage for this page is full. Back up, then delete a text you’ve finished to make room. You can keep reading, but it won’t be here next time.",
  );
  await holdOn(page, page.locator("#paras .w").first(), 500);
  await expect(page.locator(".w.d")).toHaveCount(1);
});

test("missing body shows a note @library", async ({ page }) => {
  await page.goto("./");
  await seedTexts(page, [
    { id: "gone", body: "lost one two", title: "Lost" },
    { id: "kept", body: "kept three four", title: "Kept" },
  ]);
  await page.evaluate(() => localStorage.removeItem("mist.v1.body.gone"));
  await page.reload();
  await expect(page.locator("#text-list li")).toHaveCount(2);
  await page
    .locator("#text-list li", { hasText: "Lost" })
    .locator(".open")
    .click();
  await expect(page.locator("#note")).toHaveText(
    "This text couldn’t be opened. Its saved copy may have been cleared by the browser.",
  );
  await expect(page.locator("#reader")).toBeHidden();
  await expect(page.locator("#text-list li")).toHaveCount(2);
});

test("corrupt body shows a note @library", async ({ page }) => {
  await page.goto("./");
  await seedTexts(page, [
    { id: "bad", body: "bad one two", title: "Bad" },
    { id: "kept", body: "kept three four", title: "Kept" },
  ]);
  await page.evaluate(() =>
    localStorage.setItem("mist.v1.body.bad", '{"words":3}'),
  );
  await page.reload();
  await page
    .locator("#text-list li", { hasText: "Bad" })
    .locator(".open")
    .click();
  await expect(page.locator("#note")).toHaveText(
    "This text couldn’t be opened. Its saved copy may have been cleared by the browser.",
  );
  await expect(page.locator("#library")).toBeVisible();
  await expect(page.locator("#reader")).toBeHidden();
  await expect(page.locator("#text-list li")).toHaveCount(2);
});
