import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Settings } from "../../src/storage";

/** Lets everything already queued run, the store's notifications included. */
export const tick = (): Promise<void> =>
  new Promise<void>((r) => setTimeout(r, 0));

/** The markup inside index.html's body, to give a test the app's elements. */
export function pageMarkup(): string {
  const page = readFileSync(join(process.cwd(), "index.html"), "utf8");
  return new DOMParser().parseFromString(page, "text/html").body.innerHTML;
}

export const SETTINGS: Settings = {
  lift: 0.6,
  zone: "medium",
  band: true,
  mist: "medium",
  clear: "hold",
};
