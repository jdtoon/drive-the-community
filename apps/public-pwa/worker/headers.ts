export const GATEWAY_PREFIX = "/api/";

export function isGatewayPath(pathname: string): boolean {
  return pathname.startsWith(GATEWAY_PREFIX);
}

export function hardenHeaders(source: Headers): Headers {
  const headers = new Headers(source);
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("X-Content-Type-Options", "nosniff");
  return headers;
}
