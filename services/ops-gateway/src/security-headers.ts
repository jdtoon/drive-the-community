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
