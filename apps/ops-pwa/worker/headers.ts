export const GATEWAY_PREFIX = "/ops/api/";

export function isGatewayPath(pathname: string): boolean {
  return pathname.startsWith(GATEWAY_PREFIX);
}

export function hardenHeaders(source: Headers): Headers {
  const headers = new Headers(source);
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Cache-Control", "no-store");
  return headers;
}
