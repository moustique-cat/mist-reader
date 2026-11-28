import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, readStorage, test } from "./helpers";
import type { Page } from "@playwright/test";

const FIXTURES = resolve(process.cwd(), "tests/fixtures");
const storage: Record<string, string> = JSON.parse(
  readFileSync(resolve(FIXTURES, "legacy-storage.json"), "utf8"),
);
const backup = readFileSync(resolve(FIXTURES, "legacy-backup.json"), "utf8");

const ids = Object.keys(storage)
  .filter((k) => k.startsWith("mist.v1.text."))
  .map((k) => k.slice("mist.v1.text.".length));

const metaOf = (id: string) => JSON.parse(storage[`mist.v1.text.${id}`]);
const progOf = (id: string) => JSON.parse(storage[`mist.v1.prog.${id}`]);

/** The saved texts and progress (`mist.v1.*`), without the settings. */
const dataKeys = (all: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(all).filter(([k]) => k.startsWith("mist.v1.")),
  );

/** Where "You stopped here" goes: the first word not cleared after `lastWord`, else -1. */
function markerIndex(levels: string, lastWord: number, wordCount: number) {
  if (lastWord < 0) return -1;
  for (let i = lastWord + 1; i < wordCount; i++)
    if (levels.charAt(i) !== "z") return i;
  return -1;
}

async function loadFixture(page: Page): Promise<void> {
  await page.goto("./");
  await page.evaluate((data) => {
    for (const [k, v] of Object.entries(data)) localStorage.setItem(k, v);
  }, storage);
  await page.reload();
}

test("legacy texts list with titles and counts @library", async ({ page }) => {
  expect(ids).toHaveLength(2);
  await loadFixture(page);
  await expect(page.locator("#text-list li")).toHaveCount(ids.length);
  for (const id of ids) {
    const meta = metaOf(id);
    const item = page.locator("#text-list li", { hasText: meta.title });
    await expect(item.locator(".t-title")).toHaveText(meta.title);
    await expect(item.locator(".t-meta")).toContainText(
      `${meta.wordCount.toLocaleString("en-US")} words`,
    );
  }
});

test("legacy progress and settings load @reader", async ({ page }) => {
  await loadFixture(page);
  for (const id of ids) {
    const prog = progOf(id);
    const expected = [...prog.levels].filter((c) => c === "z").length;
    expect(expected).toBeGreaterThan(0);
    await page
      .locator("#text-list li", { hasText: metaOf(id).title })
      .locator(".open")
      .click();
    await expect(page.locator(".w.d")).toHaveCount(expected);
    const at = markerIndex(prog.levels, prog.lastWord, metaOf(id).wordCount);
    const marker = page.locator("#marker");
    if (at >= 0) {
      await expect(marker).toBeVisible();
      await expect(marker).toHaveText("You stopped here");
      // It sits just above the first uncleared word after the last one
      // cleared (placed again once the fonts are in).
      await page.evaluate(() => document.fonts.ready.then(() => {}));
      const word = await page.locator("#paras .w").nth(at).boundingBox();
      const box = await marker.boundingBox();
      if (!word || !box) throw new Error("marker or word has no box");
      expect(Math.abs(box.x - word.x)).toBeLessThan(1);
      expect(box.y).toBeLessThan(word.y);
      expect(word.y - box.y).toBeLessThan(20);
    } else {
      await expect(marker).toBeHidden();
    }
    await page.getByRole("button", { name: "← Your texts" }).click();
  }
  // Opening and leaving without moving over the text rewrites nothing.
  expect(dataKeys(await readStorage(page))).toEqual(dataKeys(storage));

  const lift = storage["mist.set.lift"] ?? "0.6";
  const zone = storage["mist.set.zone"] ?? "medium";
  const band = storage["mist.set.band"] ?? "off";
  await page.locator("#text-list .open").first().click();
  await page.getByRole("button", { name: "Adjust" }).click();
  await expect(page.locator("#lift-v")).toHaveText(
    `${Number(lift).toFixed(1)} s`,
  );
  await expect(page.locator(`#zone-${zone}`)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    page.locator(band === "on" ? "#band-on" : "#band-off"),
  ).toHaveAttribute("aria-pressed", "true");
});

test("legacy backup restores into an empty app @library", async ({ page }) => {
  await page.goto("./");
  await page.locator("#restore-input").setInputFiles({
    name: "legacy-backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(backup),
  });
  await expect(page.locator("#keep-msg")).toHaveText(
    `Restored: added ${ids.length} texts.`,
  );
  await expect(page.locator("#text-list li")).toHaveCount(ids.length);
  // Each text comes back exactly, its progress included.
  const saved = await readStorage(page);
  const items: Array<{
    id: string;
    meta: unknown;
    body: string;
    progress: unknown;
  }> = JSON.parse(backup).texts;
  expect(items).toHaveLength(ids.length);
  for (const item of items) {
    expect(JSON.parse(saved[`mist.v1.text.${item.id}`])).toEqual(item.meta);
    expect(JSON.parse(saved[`mist.v1.body.${item.id}`])).toEqual(item.body);
    expect(JSON.parse(saved[`mist.v1.prog.${item.id}`])).toEqual(item.progress);
  }
});
