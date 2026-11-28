import {
  expect,
  fastLift,
  longWords,
  readStorage,
  holdOn,
  seedTexts,
  startReading,
  test,
} from "./helpers";
import type { Page } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
});

async function seedTwo(page: Page): Promise<void> {
  await seedTexts(page, [
    { id: "a", body: "alpha one two", title: "Alpha" },
    { id: "b", body: "beta three four", title: "Beta" },
  ]);
  await expect(page.locator("#text-list li")).toHaveCount(2);
}

async function backUp(page: Page): Promise<{ name: string; text: string }> {
  const dl = page.waitForEvent("download");
  await page.locator("#backup-btn").click();
  const download = await dl;
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const c of stream) chunks.push(c as Buffer);
  return {
    name: download.suggestedFilename(),
    text: Buffer.concat(chunks).toString("utf8"),
  };
}

async function restore(page: Page, content: string): Promise<void> {
  await page.locator("#restore-input").setInputFiles({
    name: "backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(content),
  });
}

test("backup downloads the documented file @library", async ({ page }) => {
  await seedTwo(page);
  const { name, text } = await backUp(page);
  expect(name).toMatch(/^mist-reader-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const data = JSON.parse(text);
  expect(data.app).toBe("mist-reader");
  expect(data.version).toBe(1);
  expect(typeof data.exportedAt).toBe("string");
  expect(data.texts).toHaveLength(2);
  for (const item of data.texts) {
    expect(Object.keys(item).sort()).toEqual(
      ["body", "id", "meta", "progress"].sort(),
    );
  }
  await expect(page.locator("#keep-msg")).toHaveText(
    "Backed up 2 texts. Keep the file somewhere you’ll find it.",
  );
});

test("restore never lowers progress @reader", async ({ page }) => {
  await fastLift(page);
  await startReading(page, longWords(10));
  const all = page.locator("#paras .w");
  await holdOn(page, all.nth(0), 500);
  await page.getByRole("button", { name: "← Your texts" }).click();
  const { text } = await backUp(page);
  await page.locator("#text-list .open").click();
  await holdOn(page, all.nth(1), 500);
  await holdOn(page, all.nth(2), 500);
  await expect(page.locator(".w.d")).toHaveCount(3);
  await page.getByRole("button", { name: "← Your texts" }).click();
  await restore(page, text);
  await expect(page.locator("#keep-msg")).toHaveText(
    "Restored: brought 1 up to date.",
  );
  await page.locator("#text-list .open").click();
  await expect(page.locator(".w.d")).toHaveCount(3);
});

test("restore adds missing texts @library", async ({ page }) => {
  await seedTexts(page, [{ id: "a", body: "alpha one two", title: "Alpha" }]);
  await expect(page.locator("#text-list li")).toHaveCount(1);
  const { text } = await backUp(page);
  const li = page.locator("#text-list li");
  await li.getByRole("button", { name: "Delete Alpha" }).click();
  await li.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.locator("#text-list li")).toHaveCount(0);
  await restore(page, text);
  await expect(page.locator("#keep-msg")).toHaveText("Restored: added 1 text.");
  await expect(page.locator("#text-list li")).toHaveCount(1);
});

test("restore ignores malformed progress @library", async ({ page }) => {
  await seedTexts(page, [
    { id: "a", body: "alpha one two", title: "Alpha", levels: "zz0" },
  ]);
  await expect(page.locator("#text-list li")).toHaveCount(1);
  const before = (await readStorage(page))["mist.v1.prog.a"];
  const meta = (title: string) => ({
    title,
    wordCount: 3,
    paraCount: 1,
    tokenizer: 1,
    createdAt: 1,
  });
  const file = {
    app: "mist-reader",
    version: 1,
    exportedAt: "2026-01-01T00:00:00.000Z",
    texts: [
      {
        id: "a",
        meta: meta("Alpha"),
        body: "alpha one two",
        progress: { gen: 1, levels: 5 },
      },
      {
        id: "b",
        meta: meta("Beta"),
        body: "beta three four",
        progress: { gen: "9", levels: "zzz" },
      },
    ],
  };
  await restore(page, JSON.stringify(file));
  await expect(page.locator("#keep-msg")).toHaveText(
    "Restored: added 1 text, brought 1 up to date.",
  );
  const saved = await readStorage(page);
  // The existing text keeps its progress; the new one starts blank.
  expect(saved["mist.v1.prog.a"]).toBe(before);
  expect(JSON.parse(saved["mist.v1.prog.b"])).toMatchObject({
    gen: 1,
    levels: "",
    cleared: 0,
    lastWord: -1,
  });
});

test.describe("malformed backups", () => {
  test("not JSON @library", async ({ page }) => {
    await restore(page, "not json");
    await expect(page.locator("#keep-msg")).toHaveText(
      "That file isn’t a Mist Reader backup.",
    );
  });

  test("wrong app @library", async ({ page }) => {
    await restore(page, '{"app":"other","texts":[]}');
    await expect(page.locator("#keep-msg")).toHaveText(
      "That file isn’t a Mist Reader backup.",
    );
  });

  test("unreadable items are skipped @library", async ({ page }) => {
    const meta = (tokenizer: number) => ({
      title: "T",
      wordCount: 2,
      paraCount: 1,
      tokenizer,
      createdAt: 1,
    });
    const file = {
      app: "mist-reader",
      version: 1,
      exportedAt: "2026-01-01T00:00:00.000Z",
      texts: [
        { id: "ok", meta: meta(1), body: "one two", progress: null },
        { id: "tok2", meta: meta(2), body: "one two", progress: null },
        { id: "nobody", meta: meta(1), progress: null },
      ],
    };
    await restore(page, JSON.stringify(file));
    await expect(page.locator("#keep-msg")).toHaveText(
      "Restored: added 1 text, skipped 2 it couldn’t read.",
    );
    await expect(page.locator("#text-list li")).toHaveCount(1);
  });
});
