export function formatNumber(n: number): string {
  return Number(n).toLocaleString();
}

export function whenText(
  ts: number | undefined,
  now: Date = new Date(),
): string {
  if (!ts) return "";
  const d = new Date(ts);
  const day = (x: Date) =>
    new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(now) - day(d)) / 86400000);
  if (diff <= 0) return "today";
  if (diff === 1) return "yesterday";
  if (diff < 7) return diff + " days ago";
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export function backupFileName(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `mist-reader-backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
}
