/** The element with this id; a missing one is a markup bug, so it throws. */
export function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error("Missing #" + id);
  return el as T;
}
