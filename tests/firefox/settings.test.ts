import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { By } from "selenium-webdriver";
import { openReader, startFirefox, type Firefox } from "./firefox";
import { servePages, type PageServer } from "./pages";

let pages: PageServer;
let profile: string;
let driver: Firefox | undefined;

beforeAll(async () => {
  pages = await servePages();
  profile = mkdtempSync(join(tmpdir(), "mist-reader-firefox-"));
});

afterAll(async () => {
  await driver?.quit();
  await pages?.close();
  rmSync(profile, { recursive: true, force: true });
});

async function pressed(id: string): Promise<string | null> {
  return (driver as Firefox)
    .findElement(By.id(id))
    .getAttribute("aria-pressed");
}

it("a setting changed in the Reader applies on another Page and after Firefox restarts", async () => {
  driver = await startFirefox(profile);
  await openReader(driver, pages.url("/article"));
  expect(await pressed("mist-medium")).toBe("true");
  await driver.findElement(By.id("settings-btn")).click();
  await driver.findElement(By.id("mist-heavy")).click();

  await openReader(driver, pages.url("/other"));
  expect(await pressed("mist-heavy")).toBe("true");

  await driver.quit();
  driver = await startFirefox(profile);
  await openReader(driver, pages.url("/article"));
  expect(await pressed("mist-heavy")).toBe("true");
  expect(
    await driver.findElement(By.id("mist-box")).getAttribute("data-mist"),
  ).toBe("heavy");
});
