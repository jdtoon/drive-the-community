import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  APP_ERROR_CODES,
  APP_ERROR_WIRE_MARKER,
  AppError,
  type AppErrorCode,
  assertNever,
  DEFAULT_STATUS_BY_CODE,
  err,
  fromShardRoutingError,
  type HttpStatus,
  isErr,
  isOk,
  ok,
  type Result,
  toErrorResponse,
  tryParseAppError,
} from "../src/index.js";

function collectTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    if (statSync(fullPath).isDirectory()) {
      results.push(...collectTsFiles(fullPath));
    } else if (entry.endsWith(".ts")) {
      results.push(fullPath);
    }
  }
  return results;
}

describe("AppError codes & HTTP status mapping", () => {
  it("defines all 9 canonical AppErrorCode values with expected default HTTP statuses", () => {
    const expectedMapping: Readonly<Record<AppErrorCode, HttpStatus>> = {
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

    expect(APP_ERROR_CODES).toHaveLength(9);
    expect(new Set(APP_ERROR_CODES)).toEqual(new Set(Object.keys(expectedMapping)));
    expect(DEFAULT_STATUS_BY_CODE).toEqual(expectedMapping);

    for (const code of APP_ERROR_CODES) {
      const error = new AppError({
        code,
        humanMessage: `Message for ${code}`,
      });
      expect(error).toBeInstanceOf(Error);
      expect(error).toBeInstanceOf(AppError);
      expect(error.code).toBe(code);
      expect(error.status).toBe(expectedMapping[code]);
      expect(error.humanMessage).toBe(`Message for ${code}`);
    }
  });

  it("supports static factories and custom HTTP status overrides", () => {
    expect(AppError.validation("Invalid text", { field: "text" }, 422).status).toBe(422);
    expect(AppError.rateLimited().code).toBe("RATE_LIMITED");
    expect(AppError.unauthorized().status).toBe(401);
    expect(AppError.forbidden().status).toBe(403);
    expect(AppError.notFound().status).toBe(404);
    expect(AppError.invalidReceipt().code).toBe("INVALID_RECEIPT");
    expect(AppError.shardRouting().code).toBe("SHARD_ROUTING_ERROR");
    expect(AppError.upstreamUnavailable().status).toBe(503);
    expect(AppError.internal().status).toBe(500);
  });

  it("scrubs sensitive keys from details", () => {
    const appErr = new AppError({
      code: "VALIDATION_ERROR",
      humanMessage: "Check input",
      details: {
        field: "category",
        token: "raw-secret-token",
        receipt: "raw-receipt",
        text: "private dua plaintext",
        dua: "private dua",
        sql: "SELECT * FROM duas",
        stack: "Error: at line 1",
        password: "pw",
        secret: "sec",
        authorization: "Bearer xyz",
        cookie: "CF_Authorization=abc",
        email: "user@example.com",
        phone: "+15551234",
        ip: "203.0.113.5",
        jwt: "eyJhbGciOi...",
      },
    });

    expect(appErr.details).toEqual({ field: "category" });
    expect(appErr.message).not.toContain("raw-secret-token");
    expect(appErr.message).not.toContain("private dua plaintext");
  });
});

describe("RPC boundary serialization & tryParseAppError", () => {
  it("survives plain Error(appErr.message) RPC boundary round-trip", () => {
    const original = new AppError({
      code: "RATE_LIMITED",
      status: 429,
      humanMessage: "Please wait before submitting again.",
      details: { retryAfterSec: 45, scope: "public-write" },
    });

    expect(original.message).toContain(APP_ERROR_WIRE_MARKER);

    const acrossRpc = new Error(original.message);
    const parsed = tryParseAppError(acrossRpc);

    expect(parsed).not.toBeNull();
    expect(parsed).toBeInstanceOf(AppError);
    expect(parsed?.code).toBe("RATE_LIMITED");
    expect(parsed?.status).toBe(429);
    expect(parsed?.humanMessage).toBe("Please wait before submitting again.");
    expect(parsed?.details).toEqual({ retryAfterSec: 45, scope: "public-write" });
  });

  it("returns null for non-AppError values and malformed wire markers", () => {
    expect(tryParseAppError(new Error("plain failure"))).toBeNull();
    expect(tryParseAppError(new Error(`broken${APP_ERROR_WIRE_MARKER}{not-json`))).toBeNull();
    expect(
      tryParseAppError(
        new Error(
          `bad-code${APP_ERROR_WIRE_MARKER}${JSON.stringify({
            code: "NON_EXISTENT",
            status: 400,
            humanMessage: "nope",
          })}`,
        ),
      ),
    ).toBeNull();
    expect(tryParseAppError(null)).toBeNull();
    expect(tryParseAppError(undefined)).toBeNull();
    expect(tryParseAppError("string error")).toBeNull();
    expect(tryParseAppError({ code: "NOT_FOUND" })).toBeNull();
  });
});

describe("toErrorResponse redaction guarantees", () => {
  it("redacts raw Error messages, stacks, and secrets with 500 INTERNAL_ERROR", async () => {
    const raw = new Error("DB password=secret-hunter2 failed at /srv/sql/query.ts:42");
    raw.stack = "Error: DB password=secret-hunter2\n    at Object.<anonymous> (/srv/app.ts:99:1)";

    const response = toErrorResponse(raw, {
      requestId: "req-abc-123",
      headers: { "Cache-Control": "no-store" },
    });

    expect(response.status).toBe(500);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(response.headers.get("cache-control")).toBe("no-store");

    const rawText = await response.text();
    expect(rawText).not.toContain("password");
    expect(rawText).not.toContain("secret-hunter2");
    expect(rawText).not.toContain("query.ts");
    expect(rawText).not.toContain("stack");

    const body = JSON.parse(rawText) as Record<string, unknown>;
    expect(body).toEqual({
      error: "Internal server error",
      code: "INTERNAL_ERROR",
      requestId: "req-abc-123",
    });
  });

  it("redacts non-Error thrown values cleanly", async () => {
    const response = toErrorResponse("fatal token=supersecret");
    expect(response.status).toBe(500);
    const body = (await response.json()) as Record<string, unknown>;
    expect(body).toEqual({
      error: "Internal server error",
      code: "INTERNAL_ERROR",
    });
  });

  it("serializes RPC-reconstructed AppError with sanitized payload and status", async () => {
    const original = AppError.forbidden("Origin not permitted", { origin: "https://evil.test" });
    const acrossRpc = new Error(original.message);
    const response = toErrorResponse(acrossRpc, { requestId: "req-403" });

    expect(response.status).toBe(403);
    const body = (await response.json()) as Record<string, unknown>;
    expect(body).toEqual({
      error: "Origin not permitted",
      code: "FORBIDDEN",
      requestId: "req-403",
      details: { origin: "https://evil.test" },
    });
  });
});

describe("fromShardRoutingError, Result helpers & assertNever", () => {
  it("converts ShardRoutingError to AppError", () => {
    const appErr = fromShardRoutingError({
      code: "SHARD_ROUTING_ERROR",
      status: 400,
      message: "Invalid dua ID prefix",
      details: { reason: "unknown_prefix" },
    });

    expect(appErr).toBeInstanceOf(AppError);
    expect(appErr.code).toBe("SHARD_ROUTING_ERROR");
    expect(appErr.status).toBe(400);
    expect(appErr.humanMessage).toBe("Invalid dua ID prefix");
    expect(appErr.details).toEqual({ reason: "unknown_prefix" });
  });

  it("constructs and narrows ok/err Result values and enforces assertNever", () => {
    const good: Result<number> = ok(42);
    const bad: Result<number> = err(AppError.notFound("Missing dua"));

    expect(isOk(good)).toBe(true);
    expect(isErr(good)).toBe(false);
    expect(isOk(bad)).toBe(false);
    expect(isErr(bad)).toBe(true);

    if (isOk(good)) {
      expect(good.value).toBe(42);
    }
    if (isErr(bad)) {
      expect(bad.error.code).toBe("NOT_FOUND");
    }

    expect(() => assertNever("unexpected" as unknown as never)).toThrow();
  });
});

describe("@final-third/errors purity invariants", () => {
  it("contains zero Date.now(), new Date(), Math.random(), or fetch() calls in src/**", () => {
    const testsDir = dirname(fileURLToPath(import.meta.url));
    const srcDir = join(testsDir, "..", "src");
    const files = collectTsFiles(srcDir);

    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const content = readFileSync(file, "utf8");
      expect(content).not.toMatch(/\bDate\.now\b/);
      expect(content).not.toMatch(/\bnew\s+Date\b/);
      expect(content).not.toMatch(/\bMath\.random\b/);
      expect(content).not.toMatch(/\bfetch\s*\(/);
    }
  });
});
