// The few WebExtension APIs the extension calls, as Firefox provides them.

interface BrowserTab {
  id?: number;
  url?: string;
}

interface StorageArea {
  get(keys: string | string[] | null): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}

declare const browser: {
  runtime: { getURL(path: string): string };
  tabs: {
    query(q: {
      active: boolean;
      currentWindow: boolean;
    }): Promise<BrowserTab[]>;
    getCurrent(): Promise<BrowserTab | undefined>;
    update(tabId: number, props: { url: string }): Promise<BrowserTab>;
    goBack(tabId: number): Promise<void>;
  };
  scripting: {
    executeScript(details: {
      target: { tabId: number };
      files: string[];
    }): Promise<Array<{ result?: unknown; error?: unknown }>>;
  };
  storage: { local: StorageArea; session: StorageArea };
};
