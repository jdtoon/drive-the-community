import type { ShardRoutingError } from "@final-third/shard-router";

export const APP_ERROR_CODES = [
  "VALIDATION_ERROR",
  "RATE_LIMITED",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "INVALID_RECEIPT",
  "SHARD_ROUTING_ERROR",
  "UPSTREAM_UNAVAILABLE",
  "INTERNAL_ERROR",
] as const;

export type AppErrorCode = (typeof APP_ERROR_CODES)[number];

export const HTTP_STATUSES = [400, 401, 403, 404, 409, 410, 413, 422, 429, 500, 502, 503] as const;

export type HttpStatus = (typeof HTTP_STATUSES)[number];

export const DEFAULT_STATUS_BY_CODE: Readonly<Record<AppErrorCode, HttpStatus>> = {
  VALIDATION_ERROR: 400,
  RATE_LIMITED: 429,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  INVALID_RECEIPT: 400,
  SHARD_ROUTING_ERROR: 400,
  UPSTREAM_UNAVAILABLE: 503,
  INTERNAL_ERROR: 500,
};

export const APP_ERROR_WIRE_MARKER = "\n[ft-app-error]";

export interface AppErrorOptions {
  readonly code: AppErrorCode;
  readonly status?: HttpStatus;
  readonly humanMessage: string;
  readonly details?: Readonly<Record<string, unknown>>;
  readonly cause?: unknown;
}

export interface AppErrorWirePayload {
  readonly code: AppErrorCode;
  readonly status: HttpStatus;
  readonly humanMessage: string;
  readonly details?: Readonly<Record<string, unknown>>;
}

export interface ErrorResponseBody {
  readonly error: string;
  readonly code: AppErrorCode;
  readonly requestId?: string;
  readonly details?: Readonly<Record<string, unknown>>;
}

export type ErrorHeadersInit = NonNullable<ConstructorParameters<typeof Headers>[0]>;

export interface ToErrorResponseOptions {
  readonly requestId?: string;
  readonly headers?: ErrorHeadersInit;
}

const APP_ERROR_CODE_SET = new Set<string>(APP_ERROR_CODES);
const HTTP_STATUS_SET = new Set<number>(HTTP_STATUSES);

const SENSITIVE_KEY_EXACT = new Set([
  "ip",
  "text",
  "dua",
  "body",
  "content",
  "query",
  "sql",
  "stack",
  "email",
  "phone",
  "token",
  "receipt",
  "cookie",
  "jwt",
  "secret",
  "password",
  "passwd",
  "authorization",
  "credential",
]);

const SENSITIVE_KEY_SUBSTRINGS = [
  "authorization",
  "cookie",
  "password",
  "passwd",
  "secret",
  "apikey",
  "credential",
  "receipt",
  "token",
  "duatext",
  "plaintext",
  "rawtext",
  "stacktrace",
  "clientip",
  "remoteip",
  "ipaddress",
  "email",
  "phone",
  "jwt",
];

const MAX_SANITIZE_DEPTH = 4;
const MAX_STRING_LENGTH = 500;

const UNSAFE_OBJECT_KEYS = new Set([
  "__proto__",
  "constructor",
  "prototype",
  "__defineGetter__",
  "__defineSetter__",
  "__lookupGetter__",
  "__lookupSetter__",
]);

function isSensitiveKey(key: string): boolean {
  if (UNSAFE_OBJECT_KEYS.has(key)) {
    return true;
  }
  const normalized = key.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (SENSITIVE_KEY_EXACT.has(normalized)) {
    return true;
  }
  return SENSITIVE_KEY_SUBSTRINGS.some((sub) => normalized.includes(sub));
}

function sanitizeValue(value: unknown, depth: number): unknown {
  if (value === null || typeof value === "boolean") {
    return value;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }
  if (typeof value === "string") {
    if (value.length > MAX_STRING_LENGTH) {
      return `${value.slice(0, MAX_STRING_LENGTH)}...`;
    }
    return value;
  }
  if (depth >= MAX_SANITIZE_DEPTH) {
    return undefined;
  }
  if (Array.isArray(value)) {
    const out: unknown[] = [];
    for (const item of value.slice(0, 20)) {
      const sanitized = sanitizeValue(item, depth + 1);
      if (sanitized !== undefined) {
        out.push(sanitized);
      }
    }
    return out;
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (UNSAFE_OBJECT_KEYS.has(key) || isSensitiveKey(key)) {
        continue;
      }
      const sanitized = sanitizeValue(entry, depth + 1);
      if (sanitized !== undefined) {
        Object.defineProperty(out, key, {
          value: sanitized,
          enumerable: true,
          writable: true,
          configurable: true,
        });
      }
    }
    return out;
  }
  return undefined;
}

function sanitizeDetails(
  details: Readonly<Record<string, unknown>> | undefined,
): Readonly<Record<string, unknown>> | undefined {
  if (
    details === undefined ||
    typeof details !== "object" ||
    details === null ||
    Array.isArray(details)
  ) {
    return undefined;
  }
  const sanitized = sanitizeValue(details, 0);
  if (
    sanitized === undefined ||
    sanitized === null ||
    typeof sanitized !== "object" ||
    Array.isArray(sanitized)
  ) {
    return undefined;
  }
  const record = sanitized as Record<string, unknown>;
  return Object.keys(record).length > 0 ? record : undefined;
}

function isAppErrorCode(value: unknown): value is AppErrorCode {
  return typeof value === "string" && APP_ERROR_CODE_SET.has(value);
}

function isHttpStatus(value: unknown): value is HttpStatus {
  return typeof value === "number" && HTTP_STATUS_SET.has(value);
}

function formatWireMessage(payload: AppErrorWirePayload): string {
  return `${payload.humanMessage}${APP_ERROR_WIRE_MARKER}${JSON.stringify(payload)}`;
}

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly status: HttpStatus;
  readonly humanMessage: string;
  readonly details?: Readonly<Record<string, unknown>>;

  constructor(options: AppErrorOptions) {
    const status = options.status ?? DEFAULT_STATUS_BY_CODE[options.code];
    const trimmedMessage = options.humanMessage.trim();
    const humanMessage = trimmedMessage.length > 0 ? trimmedMessage : "Request failed";
    const details = sanitizeDetails(options.details);

    const payload: AppErrorWirePayload = {
      code: options.code,
      status,
      humanMessage,
      ...(details !== undefined ? { details } : {}),
    };

    super(
      formatWireMessage(payload),
      options.cause !== undefined ? { cause: options.cause } : undefined,
    );

    this.name = "AppError";
    this.code = options.code;
    this.status = status;
    this.humanMessage = humanMessage;
    if (details !== undefined) {
      this.details = details;
    }
  }

  static validation(
    humanMessage: string,
    details?: Readonly<Record<string, unknown>>,
    status: HttpStatus = 400,
  ): AppError {
    return new AppError({
      code: "VALIDATION_ERROR",
      status,
      humanMessage,
      ...(details !== undefined ? { details } : {}),
    });
  }

  static rateLimited(
    humanMessage = "Too many requests. Please pause briefly and try again.",
    details?: Readonly<Record<string, unknown>>,
  ): AppError {
    return new AppError({
      code: "RATE_LIMITED",
      status: 429,
      humanMessage,
      ...(details !== undefined ? { details } : {}),
    });
  }

  static unauthorized(
    humanMessage = "Authentication required.",
    details?: Readonly<Record<string, unknown>>,
  ): AppError {
    return new AppError({
      code: "UNAUTHORIZED",
      status: 401,
      humanMessage,
      ...(details !== undefined ? { details } : {}),
    });
  }

  static forbidden(
    humanMessage = "Access denied.",
    details?: Readonly<Record<string, unknown>>,
  ): AppError {
    return new AppError({
      code: "FORBIDDEN",
      status: 403,
      humanMessage,
      ...(details !== undefined ? { details } : {}),
    });
  }

  static notFound(
    humanMessage = "Resource not found.",
    details?: Readonly<Record<string, unknown>>,
  ): AppError {
    return new AppError({
      code: "NOT_FOUND",
      status: 404,
      humanMessage,
      ...(details !== undefined ? { details } : {}),
    });
  }

  static invalidReceipt(
    humanMessage = "Invalid or malformed private receipt.",
    details?: Readonly<Record<string, unknown>>,
  ): AppError {
    return new AppError({
      code: "INVALID_RECEIPT",
      status: 400,
      humanMessage,
      ...(details !== undefined ? { details } : {}),
    });
  }

  static shardRouting(
    humanMessage = "Unable to resolve regional shard.",
    details?: Readonly<Record<string, unknown>>,
  ): AppError {
    return new AppError({
      code: "SHARD_ROUTING_ERROR",
      status: 400,
      humanMessage,
      ...(details !== undefined ? { details } : {}),
    });
  }

  static upstreamUnavailable(
    humanMessage = "Upstream service is temporarily unavailable.",
    details?: Readonly<Record<string, unknown>>,
  ): AppError {
    return new AppError({
      code: "UPSTREAM_UNAVAILABLE",
      status: 503,
      humanMessage,
      ...(details !== undefined ? { details } : {}),
    });
  }

  static internal(
    humanMessage = "Internal server error.",
    details?: Readonly<Record<string, unknown>>,
    cause?: unknown,
  ): AppError {
    return new AppError({
      code: "INTERNAL_ERROR",
      status: 500,
      humanMessage,
      ...(details !== undefined ? { details } : {}),
      ...(cause !== undefined ? { cause } : {}),
    });
  }
}

export function tryParseAppError(value: unknown): AppError | null {
  if (value instanceof AppError) {
    return value;
  }

  if (typeof value !== "object" || value === null || !("message" in value)) {
    return null;
  }

  const rawMessage = (value as { readonly message?: unknown }).message;
  if (typeof rawMessage !== "string") {
    return null;
  }

  const markerIdx = rawMessage.lastIndexOf(APP_ERROR_WIRE_MARKER);
  if (markerIdx === -1) {
    return null;
  }

  const jsonSlice = rawMessage.slice(markerIdx + APP_ERROR_WIRE_MARKER.length).trim();
  if (jsonSlice.length === 0) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonSlice);
  } catch {
    return null;
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return null;
  }

  const record = parsed as Record<string, unknown>;
  if (!isAppErrorCode(record.code) || !isHttpStatus(record.status)) {
    return null;
  }
  if (typeof record.humanMessage !== "string" || record.humanMessage.trim().length === 0) {
    return null;
  }

  let details: Readonly<Record<string, unknown>> | undefined;
  if (record.details !== undefined) {
    if (
      typeof record.details !== "object" ||
      record.details === null ||
      Array.isArray(record.details)
    ) {
      return null;
    }
    details = record.details as Readonly<Record<string, unknown>>;
  }

  return new AppError({
    code: record.code,
    status: record.status,
    humanMessage: record.humanMessage,
    ...(details !== undefined ? { details } : {}),
  });
}

export function fromShardRoutingError(error: ShardRoutingError): AppError {
  return AppError.shardRouting(error.message, error.details);
}

export function toErrorResponse(value: unknown, options?: ToErrorResponseOptions): Response {
  const headers = new Headers(options?.headers);
  headers.set("Content-Type", "application/json; charset=utf-8");

  const requestId =
    options?.requestId !== undefined && options.requestId.trim().length > 0
      ? options.requestId.trim()
      : undefined;

  const appError = tryParseAppError(value);
  if (appError !== null) {
    const body: ErrorResponseBody = {
      error: appError.humanMessage,
      code: appError.code,
      ...(requestId !== undefined ? { requestId } : {}),
      ...(appError.details !== undefined ? { details: appError.details } : {}),
    };
    return new Response(JSON.stringify(body), {
      status: appError.status,
      headers,
    });
  }

  const fallbackBody: ErrorResponseBody = {
    error: "Internal server error",
    code: "INTERNAL_ERROR",
    ...(requestId !== undefined ? { requestId } : {}),
  };
  return new Response(JSON.stringify(fallbackBody), {
    status: 500,
    headers,
  });
}
