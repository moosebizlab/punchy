/** Normalize anything a camera or a human can give us into a pass serial number. */
export function normalizeScannedCode(raw: string): string {
  const value = raw.trim();
  if (!value) return "";
  try {
    const url = new URL(value);
    const match = /\/card\/([^/?#]+)/.exec(url.pathname);
    if (match) return decodeURIComponent(match[1]);
    const query = url.searchParams.get("serial");
    if (query) return query;
  } catch {
    // Not a URL; treat as a plain code.
  }
  return value.replace(/^https?:\/\//i, "").split(/[?#]/)[0];
}
