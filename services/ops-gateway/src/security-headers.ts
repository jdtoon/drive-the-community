export const OPS_SECURITY_HEADERS: Readonly<Record<string, string>> = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  Pragma: "no-cache",
  "X-Content-Type-Options": "nosniff",
};

export function applyOpsSecurityHeaders(headers: Headers): void {
  for (const [key, value] of Object.entries(OPS_SECURITY_HEADERS)) {
    headers.set(key, value);
  }
}

export function mergeVaryHeader(headers: Headers, headerName: string): void {
  const existing = headers.get("Vary");
  if (existing === null || existing.trim().length === 0) {
    headers.set("Vary", headerName);
    return;
  }
  const parts = existing
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  const targetLower = headerName.toLowerCase();
  if (!parts.some((part) => part.toLowerCase() === targetLower)) {
    parts.push(headerName);
  }
  headers.set("Vary", parts.join(", "));
}
