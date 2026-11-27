import type { Store } from "../storage";

/** Text bodies already read or written in this visit; others come from the store. */
export class BodyCache {
  private readonly store: Store;
  private readonly bodies = new Map<string, string>();

  constructor(store: Store) {
    this.store = store;
  }

  get(id: string): Promise<string> {
    const cached = this.bodies.get(id);
    if (cached !== undefined) return Promise.resolve(cached);
    return this.store.readBody(id).then((body) => {
      this.bodies.set(id, body);
      return body;
    });
  }

  set(id: string, body: string): void {
    this.bodies.set(id, body);
  }
}
