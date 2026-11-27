export type StoreErrorCode = "quota_exceeded" | "missing" | "unavailable";

export class StoreError extends Error {
  readonly code: StoreErrorCode;
  constructor(code: StoreErrorCode, cause?: unknown) {
    super(code, { cause });
    this.name = "StoreError";
    this.code = code;
  }
}

function field(e: unknown, key: "name" | "code"): unknown {
  return typeof e === "object" && e !== null
    ? (e as Record<string, unknown>)[key]
    : undefined;
}

/** Maps anything thrown by a storage call to a StoreError. */
export function toStoreError(e: unknown): StoreError {
  if (e instanceof StoreError) return e;
  const name = field(e, "name");
  const code = field(e, "code");
  if (
    code === "quota_exceeded" ||
    name === "QuotaExceededError" ||
    name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    code === 22 ||
    code === 1014
  )
    return new StoreError("quota_exceeded", e);
  return new StoreError(code === "missing" ? "missing" : "unavailable", e);
}
