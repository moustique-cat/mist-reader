// The text passes from the button to the Reader page in the extension's
// session storage: in memory, gone when Firefox closes, never on disk.

export interface HandOver {
  title: string;
  paras: string[];
}

const keyFor = (tabId: number): string => `reading.${tabId}`;

export function handOver(tabId: number, text: HandOver): Promise<void> {
  return browser.storage.session.set({ [keyFor(tabId)]: text });
}

export async function takeOver(tabId: number): Promise<HandOver | null> {
  const key = keyFor(tabId);
  const got = await browser.storage.session.get(key);
  return (got[key] as HandOver | undefined) ?? null;
}
