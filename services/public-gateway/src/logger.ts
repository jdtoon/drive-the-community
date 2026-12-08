export type LogLevel = "info" | "warn" | "error";

export interface RequestLogEntry {
  readonly ts: string;
  readonly level: LogLevel;
  readonly service: string;
  readonly env: string;
  readonly requestId: string;
  readonly method: string;
  readonly path: string;
  readonly status: number;
  readonly durationMs: number;
  readonly errorCode?: string;
}

export type LogSink = (line: string) => void;

const FORBIDDEN_LOG_KEYS = new Set([
  "authorization",
  "cfaccessjwtassertion",
  "cookie",
  "token",
  "receipt",
  "receipthash",
  "receipthashes",
  "receipttoken",
  "text",
  "dua",
  "duatext",
  "ip",
  "clientip",
  "remoteip",
  "email",
  "password",
  "secret",
]);

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function scrubLogPayload(
  record: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if (FORBIDDEN_LOG_KEYS.has(normalizeKey(key))) {
      continue;
    }
    if (value !== undefined) {
      clean[key] = value;
    }
  }
  return clean;
}

export function emitRequestLog(sink: LogSink, entry: RequestLogEntry): void {
  const level: LogLevel = entry.status >= 500 ? "error" : entry.status >= 400 ? "warn" : "info";
  const payload = scrubLogPayload({
    ts: entry.ts,
    level,
    service: entry.service,
    env: entry.env,
    requestId: entry.requestId,
    method: entry.method,
    path: entry.path,
    status: entry.status,
    durationMs: entry.durationMs,
    ...(entry.errorCode !== undefined ? { errorCode: entry.errorCode } : {}),
  });
  sink(JSON.stringify(payload));
}
