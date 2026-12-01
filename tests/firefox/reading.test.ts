import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { By, Key } from "selenium-webdriver";
import {
  clearedCount,
  openReader,
  panelMessage,
  pressButton,
  readerParagraphs,
  scrollY,
  startFirefox,
  WAIT_MS,
  waitForPage,
  waitForReader,
  type Firefox,
} from "./firefox";
import {
  ARTICLE_PARAS,
  ARTICLE_TITLE,
  servePages,
  type PageServer,
} from "./pages";

const NO_ARTICLE =
  "No article found on this page. Select the text you want to read, then press the button again.";
const PROTECTED =
  "Firefox doesn’t let extensions read this page. That includes its own pages, addons.mozilla.org and PDFs.";

let pages: PageServer;
let driver: Firefox;

beforeAll(async () => {
  pages = await servePages();
  driver = await startFirefox();
});

afterAll(async () => {
  await driver?.quit();
  await pages?.close();
});

/** Holds the mouse button down on the word for `ms`, then lets go. */
async function holdOn(index: number, ms: number): Promise<void> {
  const word = (await driver.findElements(By.css("#paras .w")))[index];
  await driver
    .actions({ async: true })
    .move({ origin: word })
    .press()
    .pause(ms)
    .release()
    .perform();
}

describe("opening the Reader", () => {
  it("shows the Page's Article, fully misted, under the Page's title", async () => {
    await openReader(driver, pages.url("/article"));
    expect(await driver.getTitle()).toBe(ARTICLE_TITLE);
    expect(
      await driver.findElement(By.id("title-input")).getAttribute("value"),
    ).toBe(ARTICLE_TITLE);
    expect(await readerParagraphs(driver)).toEqual(ARTICLE_PARAS);
    expect(await clearedCount(driver)).toBe(0);
    const words = ARTICLE_PARAS.join(" ").split(" ").length;
    expect(await driver.findElement(By.id("r-status")).getText()).toMatch(
      new RegExp(`^0 of ${words.toLocaleString("en-US")} words`),
    );
  });

  it("reads the Selection instead of the Article", async () => {
    await driver.get(pages.url("/article"));
    await driver.executeScript(() =>
      getSelection()?.selectAllChildren(document.getElementById("p3") as Node),
    );
    await pressButton(driver);
    await waitForReader(driver);
    expect(await readerParagraphs(driver)).toEqual([ARTICLE_PARAS[3]]);
  });

  it("says so when the Page has no article, and stays on the Page", async () => {
    const url = pages.url("/no-article");
    await driver.get(url);
    await pressButton(driver);
    expect(await panelMessage(driver)).toBe(NO_ARTICLE);
    expect(await driver.getCurrentUrl()).toBe(url);
  });

  it.each(["about:preferences", "/document.pdf"])(
    "says Firefox doesn't let it read %s",
    async (where) => {
      const url = where.startsWith("/") ? pages.url(where) : where;
      await driver.get(url);
      await pressButton(driver);
      expect(await panelMessage(driver)).toBe(PROTECTED);
      expect(await driver.getCurrentUrl()).toBe(url);
    },
  );
});

describe("in the Reader", () => {
  beforeEach(async () => {
    await openReader(driver, pages.url("/article"));
  });

  it("holding the mouse button on a word clears it", async () => {
    await holdOn(0, 900);
    expect(
      await driver.findElement(By.css("#paras .w")).getAttribute("class"),
    ).toMatch(/\bd\b/);
  });

  it("the throttle clears forward and stops when let go", async () => {
    const grip = await driver.findElement(By.id("throttle-grip"));
    const track = await driver.findElement(By.id("throttle-track")).getRect();
    const actions = driver.actions({ async: true });
    await actions
      .move({ origin: grip })
      .press()
      .move({ origin: grip, x: Math.round(track.width), y: 0 })
      .perform();
    await driver.wait(async () => (await clearedCount(driver)) >= 5, WAIT_MS);
    await actions.clear();
    await driver.actions({ async: true }).release().perform();
    const n = await clearedCount(driver);
    await driver.sleep(600);
    expect(await clearedCount(driver)).toBe(n);
  });

  it("Focus hides everything but the text", async () => {
    await driver.findElement(By.id("focus-btn")).click();
    expect(
      await driver.findElement(By.css("body")).getAttribute("class"),
    ).toContain("focus");
    expect(
      await driver.findElement(By.id("exit-focus-btn")).isDisplayed(),
    ).toBe(true);
  });

  it("keeps nothing: the Reader opens fully misted again", async () => {
    await holdOn(0, 900);
    expect(await clearedCount(driver)).toBeGreaterThan(0);
    await driver.findElement(By.id("back-btn")).click();
    await waitForPage(driver, pages.url("/article"));
    await pressButton(driver);
    await waitForReader(driver);
    expect(await clearedCount(driver)).toBe(0);
  });
});

describe("going back to the Page", () => {
  const ways: Record<string, () => Promise<void>> = {
    "the back button": async () => {
      await driver.findElement(By.id("back-btn")).click();
    },
    Esc: async () => {
      await driver.actions().sendKeys(Key.ESCAPE).perform();
    },
    "the toolbar button": () => pressButton(driver),
  };

  it.each(Object.keys(ways))(
    // Firefox may keep the Page in its back-forward cache or load it again;
    // either way it comes back with the same content, scrolled where it was.
    "%s returns to the Page as it was, at the same place",
    async (way) => {
      const url = pages.url("/article");
      await driver.get(url);
      await driver.executeScript(() => window.scrollTo(0, 800));
      const at = await scrollY(driver);
      expect(at).toBeGreaterThan(400);
      const before = await driver.executeScript<string>(
        () => document.body.innerHTML,
      );
      await pressButton(driver);
      await waitForReader(driver);

      await ways[way]();

      await waitForPage(driver, url);
      await driver.wait(async () => (await scrollY(driver)) === at, WAIT_MS);
      expect(
        await driver.executeScript<string>(() => document.body.innerHTML),
      ).toBe(before);
    },
  );
});
