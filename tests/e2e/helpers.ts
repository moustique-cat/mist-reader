import {
  test as base,
  expect,
  type Locator,
  type Page,
} from "@playwright/test";

export { expect };

export const test = base.extend<{ thirdPartyRequests: string[] }>({
  thirdPartyRequests: [
    async ({ page }, use) => {
      const urls: string[] = [];
      await page.route("**/*", (route) => {
        const url = route.request().url();
        urls.push(url);
        if (new URL(url).hostname === "localhost") return route.continue();
        return route.abort();
      });
      await use(urls);
    },
    { auto: true },
  ],
});

export async function pasteText(page: Page, text: string): Promise<void> {
  await page.locator("#paste-box").fill(text);
  await page.locator("#paste-box").dispatchEvent("input");
}

export async function startReading(page: Page, text: string): Promise<void> {
  await pasteText(page, text);
  await page.getByRole("button", { name: "Start reading" }).click();
}

/** Opens the Text with this title from the Library, or the first one. */
export async function openText(page: Page, title?: string): Promise<void> {
  const item = title
    ? page.locator("#text-list li", { hasText: title })
    : page.locator("#text-list li").first();
  await item.locator(".open").click();
}

export async function backToLibrary(page: Page): Promise<void> {
  await page.getByRole("button", { name: "← Your texts" }).click();
}

/** Puts the mist back over the open Text, from the Adjust panel. */
export async function startOver(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Adjust" }).click();
  await page.locator("#reset-btn").click();
  await page.locator("#reset-yes").click();
}

/** The element's box on screen; fails the test if it isn't showing. */
export async function boxOf(
  element: Locator,
): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await element.boundingBox();
  if (!box) throw new Error("the element is not visible");
  return box;
}

/** Press the mouse button on the word and keep it down for `ms`. */
export async function pressOn(
  page: Page,
  word: Locator,
  ms: number,
): Promise<void> {
  const box = await boxOf(word);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(ms);
}

/** Hold the mouse button down on the word for `ms`, then let go. */
export async function holdOn(
  page: Page,
  word: Locator,
  ms: number,
): Promise<void> {
  await pressOn(page, word, ms);
  await page.mouse.up();
}

/** Move next to the word, then onto it (this arms hover clearing), then wait. */
export async function restOn(
  page: Page,
  word: Locator,
  ms: number,
): Promise<void> {
  const box = await boxOf(word);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x - 5, y);
  await page.mouse.move(x, y);
  await page.waitForTimeout(ms);
}

/** Saves a setting as the Adjust panel would, then reloads so it applies. */
export async function storeSetting(
  page: Page,
  key: "lift" | "clear",
  value: string,
): Promise<void> {
  await page.evaluate(
    ([k, v]) => localStorage.setItem(`mist.set.${k}`, v),
    [key, value],
  );
  await page.reload();
}

/** Switch to clearing by hovering, as the Adjust panel's setting would. */
export async function clearByHover(page: Page): Promise<void> {
  await storeSetting(page, "clear", "hover");
}

/** The shortest lift time, so a word clears in 0.2 s. */
export async function fastLift(page: Page): Promise<void> {
  await storeSetting(page, "lift", "0.2");
}

export async function readStorage(page: Page): Promise<Record<string, string>> {
  return page.evaluate(() => {
    const out: Record<string, string> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith("mist."))
        out[k] = localStorage.getItem(k) as string;
    }
    return out;
  });
}

/** The saved Progress of the only Text in storage. */
export async function savedProgress(
  page: Page,
): Promise<Record<string, unknown>> {
  const storage = await readStorage(page);
  const keys = Object.keys(storage).filter((k) =>
    k.startsWith("mist.v1.prog."),
  );
  expect(keys).toHaveLength(1);
  return JSON.parse(storage[keys[0]]);
}

export async function seedTexts(
  page: Page,
  items: Array<{
    id: string;
    body: string;
    title?: string;
    levels?: string;
    gen?: number;
  }>,
): Promise<void> {
  const records = items.map((it) => {
    const paras = it.body.split("\n");
    const n = paras.reduce((sum, p) => sum + p.split(" ").length, 0);
    const levels = it.levels ?? "0".repeat(n);
    const cleared = [...levels].filter((c) => c === "z").length;
    const now = Date.now();
    return {
      id: it.id,
      body: it.body,
      meta: {
        title: it.title ?? paras[0],
        wordCount: n,
        paraCount: paras.length,
        tokenizer: 1,
        createdAt: now,
      },
      prog: {
        gen: it.gen ?? 1,
        levels,
        cleared,
        lastWord: -1,
        activeMs: 0,
        wordCount: n,
        updatedAt: now,
      },
    };
  });
  await page.evaluate((recs) => {
    for (const r of recs) {
      localStorage.setItem(`mist.v1.body.${r.id}`, JSON.stringify(r.body));
      localStorage.setItem(`mist.v1.prog.${r.id}`, JSON.stringify(r.prog));
      localStorage.setItem(`mist.v1.text.${r.id}`, JSON.stringify(r.meta));
    }
  }, records);
  await page.reload();
}

/** Two short Texts, "Alpha" (id a) and "Beta" (id b), listed in the Library. */
export async function seedAlphaAndBeta(page: Page): Promise<void> {
  await seedTexts(page, [
    { id: "a", body: "alpha one two", title: "Alpha" },
    { id: "b", body: "beta three four", title: "Beta" },
  ]);
  await expect(page.locator("#text-list li")).toHaveCount(2);
}

/** Deletes the Text with this title from the Library, confirming. */
export async function deleteText(page: Page, title: string): Promise<void> {
  const item = page.locator("#text-list li", { hasText: title });
  await item.getByRole("button", { name: `Delete ${title}` }).click();
  await item.getByRole("button", { name: "Delete", exact: true }).click();
}

const LONG_WORD = "internationalisation";

/** n copies of a 20-letter word, so one `holdOn` clears exactly one word. */
export function longWords(n: number): string {
  return Array(n).fill(LONG_WORD).join(" ");
}

/** Press the throttle's grip and drag it to `fraction` of its travel, button held. */
export async function holdThrottle(
  page: Page,
  fraction: number,
): Promise<void> {
  const grip = await boxOf(page.locator("#throttle-grip"));
  const track = await boxOf(page.locator("#throttle-track"));
  const y = grip.y + grip.height / 2;
  const x0 = grip.x + grip.width / 2;
  await page.mouse.move(x0, y);
  await page.mouse.down();
  await page.mouse.move(x0 + fraction * (track.width - grip.width), y, {
    steps: 5,
  });
}

export async function releaseThrottle(page: Page): Promise<void> {
  await page.mouse.up();
}
