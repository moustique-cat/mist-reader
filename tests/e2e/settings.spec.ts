import { expect, readStorage, startReading, test } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
});

test("defaults @reader", async ({ page }) => {
  await startReading(page, "one two three");
  await page.getByRole("button", { name: "Adjust" }).click();
  await expect(page.locator("#mist-medium")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("#mist-box")).toHaveAttribute(
    "data-mist",
    "medium",
  );
  await expect(page.locator("#lift-v")).toHaveText("0.6 s");
  await expect(page.locator("#zone-medium")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("#band-off")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("#clear-hold")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("#clear-hover")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expect(page.locator("#mist-box")).toHaveAttribute("data-clear", "hold");
});

test("settings persist @reader", async ({ page }) => {
  await startReading(page, "one two three");
  await page.getByRole("button", { name: "Adjust" }).click();
  await page.locator("#mist-heavy").click();
  await page.locator("#lift").fill("0.9");
  await page.locator("#zone-wide").click();
  await page.locator("#band-on").click();
  await page.locator("#clear-hover").click();
  await page.reload();
  await expect(page.locator("#mist-heavy")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("#mist-box")).toHaveAttribute("data-mist", "heavy");
  await expect(page.locator("#lift-v")).toHaveText("0.9 s");
  await expect(page.locator("#zone-wide")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("#band-on")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("#clear-hover")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("#mist-box")).toHaveAttribute(
    "data-clear",
    "hover",
  );
  const storage = await readStorage(page);
  expect(storage["mist.set.clear"]).toBe("hover");
  expect(storage["mist.set.mist"]).toBe("heavy");
  expect(storage["mist.set.lift"]).toBe("0.9");
  expect(storage["mist.set.zone"]).toBe("wide");
  expect(storage["mist.set.band"]).toBe("on");
});

test("the mist setting changes how much the words are blurred @reader", async ({
  page,
}) => {
  await startReading(page, "one two three");
  await page.getByRole("button", { name: "Adjust" }).click();
  const word = page.locator("#paras .w").first();
  const blur = () =>
    word.evaluate((el) => getComputedStyle(el).textShadow.split(" ").at(-1));
  expect(await blur()).toBe("8px");
  await page.locator("#mist-heavy").click();
  expect(await blur()).toBe("11px");
  await page.locator("#mist-light").click();
  expect(await blur()).toBe("5px");
});

test("invalid stored settings fall back @reader", async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem("mist.set.lift", "7");
    localStorage.setItem("mist.set.zone", "huge");
    localStorage.setItem("mist.set.mist", "fog");
    localStorage.setItem("mist.set.clear", "stare");
  });
  await page.reload();
  await expect(page.locator("#clear-hold")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("#lift-v")).toHaveText("0.6 s");
  await expect(page.locator("#zone-medium")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("#mist-medium")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});
