import { expect, longWords, restOn, seedTexts, test } from "./helpers";

test.skip(
  process.env.E2E_TARGET === "legacy",
  "budgets apply to the app build",
);

test("no third-party requests", async ({ page, thirdPartyRequests }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Try a sample passage" }).click();
  await expect(page.locator("#reader")).toBeVisible();

  const own = thirdPartyRequests
    .map((u) => new URL(u))
    // The browser asks for the favicon by itself; the original page does too.
    .filter((u) => u.pathname !== "/favicon.ico");
  const foreign = own.filter((u) => u.hostname !== "localhost");
  expect(foreign.map(String)).toEqual([]);
  for (const u of own) {
    const ok = u.pathname.endsWith("/") || u.pathname.endsWith("/index.html");
    expect(ok || u.pathname.endsWith(".woff2"), u.pathname).toBe(true);
  }
});

test("library is not rebuilt while reading", async ({ page }) => {
  await page.goto("./");
  await seedTexts(page, [
    { id: "a", body: longWords(12), title: "Alpha" },
    { id: "b", body: "second text here", title: "Beta" },
    { id: "c", body: "third text here", title: "Gamma" },
  ]);
  await page.getByText("Alpha").first().click();
  await expect(page.locator("#reader")).toBeVisible();

  await page.evaluate(() => {
    const w = window as unknown as { __mutations: number };
    w.__mutations = 0;
    const list = document.getElementById("text-list") as HTMLElement;
    new MutationObserver((records) => {
      w.__mutations += records.length;
    }).observe(list, { childList: true, subtree: true, attributes: true });
  });

  const words = page.locator("#paras .w");
  for (let i = 0; i < 10; i++) await restOn(page, words.nth(i), 300);

  const count = await page.evaluate(
    () => (window as unknown as { __mutations: number }).__mutations,
  );
  expect(count).toBe(0);
});
