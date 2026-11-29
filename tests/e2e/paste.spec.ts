import { expect, pasteText, test } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
});

test("pasting shows word count and reading time @library", async ({ page }) => {
  await pasteText(page, "one two three");
  await expect(page.locator("#paste-size")).toHaveText(
    "3 words · under a minute",
  );
  await expect(
    page.getByRole("button", { name: "Start reading" }),
  ).toBeEnabled();
});

test("single word uses singular @library", async ({ page }) => {
  await pasteText(page, "hello");
  await expect(page.locator("#paste-size")).toHaveText(
    "1 word · under a minute",
  );
});

test("paste anywhere fills the box @library", async ({ page }) => {
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.setData("text/plain", "a b");
    document.body.dispatchEvent(
      new ClipboardEvent("paste", {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      }),
    );
  });
  await expect(page.locator("#paste-box")).toHaveValue("a b");
});

const LIST_HTML =
  "<p>Three ways:</p><ol><li><strong>Switch.</strong> One</li><li>Lay over</li></ol>";
const LIST_PLAIN = "Three ways:\n\nSwitch. One\nLay over";
const LIST_TEXT = "Three ways:\n\n1. Switch. One\n\n2. Lay over";

test("paste anywhere keeps list items apart and numbered @library", async ({
  page,
}) => {
  await page.evaluate(
    ([html, plain]) => {
      const data = new DataTransfer();
      data.setData("text/html", html);
      data.setData("text/plain", plain);
      document.body.dispatchEvent(
        new ClipboardEvent("paste", {
          clipboardData: data,
          bubbles: true,
          cancelable: true,
        }),
      );
    },
    [LIST_HTML, LIST_PLAIN],
  );
  await expect(page.locator("#paste-box")).toHaveValue(LIST_TEXT);
  await expect(page.locator("#paste-size")).toContainText("8 words");
});

test.describe("with the real clipboard", () => {
  test.use({ permissions: ["clipboard-read", "clipboard-write"] });

  async function copy(
    page: import("@playwright/test").Page,
    html: string,
    plain: string,
  ): Promise<void> {
    await page.evaluate(
      ([h, p]) =>
        navigator.clipboard.write([
          new ClipboardItem({
            "text/html": new Blob([h], { type: "text/html" }),
            "text/plain": new Blob([p], { type: "text/plain" }),
          }),
        ]),
      [html, plain],
    );
  }

  test("pasting into the box keeps list items apart and numbered @library", async ({
    page,
  }) => {
    await copy(page, LIST_HTML, LIST_PLAIN);
    await page.locator("#paste-box").focus();
    await page.keyboard.press("ControlOrMeta+V");
    await expect(page.locator("#paste-box")).toHaveValue(LIST_TEXT);
    await expect(page.locator("#paste-size")).toContainText("8 words");
    await page.getByRole("button", { name: "Start reading" }).click();
    await expect(page.locator("#paras > p")).toHaveText([
      "Three ways:",
      "1. Switch. One",
      "2. Lay over",
    ]);
  });

  test("pasting into the box goes where the cursor is, and undoes @library", async ({
    page,
  }) => {
    const box = page.locator("#paste-box");
    await pasteText(page, "before after");
    await box.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(7, 7));
    await copy(page, "<ul><li>mid</li></ul>", "mid");
    await page.keyboard.press("ControlOrMeta+V");
    await expect(box).toHaveValue("before \u2022 midafter");
    await page.keyboard.press("ControlOrMeta+Z");
    await expect(box).toHaveValue("before after");
  });

  test("plain text pastes into the box as it is @library", async ({ page }) => {
    await page.evaluate(() => navigator.clipboard.writeText("a\nb"));
    await page.locator("#paste-box").focus();
    await page.keyboard.press("ControlOrMeta+V");
    await expect(page.locator("#paste-box")).toHaveValue("a\nb");
  });
});

test("Ctrl+Enter starts reading @reader", async ({ page }) => {
  await pasteText(page, "one two three");
  await page.locator("#paste-box").press("Control+Enter");
  await expect(page.locator("#reader")).toBeVisible();
  await expect(page.locator("#paras .w")).toHaveCount(3);
});

test("sample passage opens the fog text @reader", async ({ page }) => {
  await page.getByRole("button", { name: "Try a sample passage" }).click();
  await expect(page.locator("#title-input")).toHaveValue("How fog forms");
});
