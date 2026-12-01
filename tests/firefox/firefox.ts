import { existsSync } from "node:fs";
import { delimiter, join, resolve } from "node:path";
import { Builder, By, until } from "selenium-webdriver";
import firefox from "selenium-webdriver/firefox.js";

/** The driver, with the extension call newer than the published types. */
export type Firefox = firefox.Driver & {
  installWebExtension(
    path: string,
    options: { permanent: boolean },
  ): Promise<unknown>;
};

// Real Firefox with the built extension installed as a temporary add-on,
// driven through geckodriver, always with a new empty profile unless a test
// gives its own. FIREFOX_PATH and GECKODRIVER_PATH point at existing
// binaries; otherwise they are looked for on the PATH, as on CI. The Firefox
// someone browses with is never picked up from where it is installed.
// Nothing is downloaded.

const EXTENSION_DIR = resolve(process.cwd(), "dist-extension");
/** The toolbar button Firefox makes from the add-on ID in the manifest. */
const BUTTON =
  "#mist-reader_moustique-cat-browser-action .unified-extensions-item-action-button";
const WAIT_MS = 10000;

function onPath(name: string): string | undefined {
  for (const dir of (process.env.PATH ?? "").split(delimiter)) {
    const file = join(dir, name);
    if (existsSync(file)) return file;
  }
  return undefined;
}

function binary(envName: string, name: string, extra: string[]): string {
  const found =
    process.env[envName] ?? [...extra].find(existsSync) ?? onPath(name);
  if (!found)
    throw new Error(`${name} not found: install it or set ${envName}`);
  return found;
}

/**
 * Starts Firefox with the extension. Given a profile folder, Firefox uses it
 * in place, so what the extension stores is still there in the next start.
 */
export async function startFirefox(profile?: string): Promise<Firefox> {
  const service = new firefox.ServiceBuilder(
    binary(
      "GECKODRIVER_PATH",
      "geckodriver",
      process.env.GECKOWEBDRIVER
        ? [join(process.env.GECKOWEBDRIVER, "geckodriver")]
        : [],
    ),
  ).addArguments("--allow-system-access");
  const options = new firefox.Options()
    .setBinary(binary("FIREFOX_PATH", "firefox", []))
    .addArguments("-headless");
  options.enableBidi();
  if (profile) {
    options.addArguments("-profile", profile);
    // A temporary add-on is removed when Firefox quits; these keep its
    // storage and address, as for an add-on installed from AMO.
    options.setPreference(
      "extensions.webextensions.keepStorageOnUninstall",
      true,
    );
    options.setPreference("extensions.webextensions.keepUuidOnUninstall", true);
  }
  const driver = (await new Builder()
    .forBrowser("firefox")
    .setFirefoxService(service)
    .setFirefoxOptions(options)
    .build()) as Firefox;
  await driver.installWebExtension(EXTENSION_DIR, { permanent: false });
  return driver;
}

/** Presses the extension's button on Firefox's toolbar. */
export async function pressButton(driver: Firefox): Promise<void> {
  await driver.setContext(firefox.Context.CHROME);
  try {
    await driver.findElement(By.css(BUTTON)).click();
  } finally {
    await driver.setContext(firefox.Context.CONTENT);
  }
}

/**
 * The message in the button's panel, as Firefox's accessibility tree has it
 * (the panel is drawn in another process, out of WebDriver's reach). The
 * panel is then closed, as a click elsewhere would.
 */
export async function panelMessage(driver: Firefox): Promise<string> {
  await driver.setContext(firefox.Context.CHROME);
  try {
    return await driver.wait(
      () =>
        driver.executeScript<string>(`
          const svc = Cc["@mozilla.org/accessibilityService;1"].getService(Ci.nsIAccessibilityService);
          const panel = document.querySelector(".webextension-popup-browser");
          const find = (a) => {
            if (!a) return "";
            if (svc.getStringRole(a.role) === "statusbar") return a.firstChild?.name ?? "";
            for (let c = a.firstChild; c; c = c.nextSibling) {
              const found = find(c);
              if (found) return found;
            }
            return "";
          };
          return panel ? find(svc.getAccessibleFor(panel)) : "";`),
      WAIT_MS,
      "the button's panel shows no message",
    );
  } finally {
    await driver.executeScript(
      `document.querySelector(".webextension-popup-browser")?.closest("panel")?.hidePopup();`,
    );
    await driver.setContext(firefox.Context.CONTENT);
  }
}

/** Opens the Page and presses the button, then waits for the Reader. */
export async function openReader(driver: Firefox, url: string): Promise<void> {
  await driver.get(url);
  await pressButton(driver);
  await waitForReader(driver);
}

export async function waitForReader(driver: Firefox): Promise<void> {
  await driver.wait(until.urlContains("/reader.html"), WAIT_MS);
  await driver.wait(until.elementLocated(By.css("#paras .w")), WAIT_MS);
}

/** The Reader's paragraphs, as text. */
export async function readerParagraphs(driver: Firefox): Promise<string[]> {
  return driver.executeScript<string[]>(() =>
    [...document.querySelectorAll("#paras p")].map((p) => p.textContent ?? ""),
  );
}

export async function clearedCount(driver: Firefox): Promise<number> {
  return (await driver.findElements(By.css("#paras .w.d"))).length;
}

/** Waits until the tab is back on `url`, the Page. */
export async function waitForPage(driver: Firefox, url: string): Promise<void> {
  await driver.wait(until.urlIs(url), WAIT_MS);
}

export async function scrollY(driver: Firefox): Promise<number> {
  return driver.executeScript<number>(() => window.scrollY);
}

export { WAIT_MS };
