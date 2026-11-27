import { expect, test } from "./helpers";

test("library opens with an empty paste box", async ({ page }) => {
  await page.goto("./");
  await expect(
    page.getByRole("heading", { name: "Mist Reader" }),
  ).toBeVisible();
  await expect(page.locator("#paste-size")).toHaveText("Nothing pasted yet");
  await expect(
    page.getByRole("button", { name: "Start reading" }),
  ).toBeDisabled();
});
