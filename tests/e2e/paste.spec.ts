import { expect, pasteText, test } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
});

test("the library opens with an empty paste box", async ({ page }) => {
  await expect(
    page.getByRole("heading", { name: "Mist Reader" }),
  ).toBeVisible();
  await expect(page.locator("#paste-size")).toHaveText("Nothing pasted yet");
  await expect(
    page.getByRole("button", { name: "Start reading" }),
  ).toBeDisabled();
});

test("pasting shows word count and reading time", async ({ page }) => {
  await pasteText(page, "one two three");
  await expect(page.locator("#paste-size")).toHaveText(
    "3 words · under a minute",
  );
  await expect(
    page.getByRole("button", { name: "Start reading" }),
  ).toBeEnabled();
});

test("single word uses singular", async ({ page }) => {
  await pasteText(page, "hello");
  await expect(page.locator("#paste-size")).toHaveText(
    "1 word · under a minute",
  );
});

test("paste anywhere fills the box", async ({ page }) => {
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

test("Ctrl+Enter starts reading", async ({ page }) => {
  await pasteText(page, "one two three");
  await page.locator("#paste-box").press("Control+Enter");
  await expect(page.locator("#reader")).toBeVisible();
  await expect(page.locator("#paras .w")).toHaveCount(3);
});

test("sample passage opens the fog text", async ({ page }) => {
  await page.getByRole("button", { name: "Try a sample passage" }).click();
  await expect(page.locator("#title-input")).toHaveValue("How fog forms");
});
