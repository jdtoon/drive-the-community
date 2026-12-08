import { AppError } from "@final-third/errors";
import { describe, expect, it, vi } from "vitest";
import { createPublicApp } from "../src/app.js";
import type { PublicGatewayEnv } from "../src/env.js";
import { scrubLogPayload } from "../src/logger.js";
import type { RateLimitInput } from "../src/rate-limit.js";
import { sha256Hex } from "../src/receipt.js";
import { ALLOWED_ORIGIN, createMockServices, FIXED_NOW } from "./helpers.js";

describe("public-gateway /health and CORS", () => {
  it("returns 200 health payload", async () => {
    const { env } = createMockServices();
    const app = createPublicApp({ now: () => FIXED_NOW, log: () => undefined });

    const res = await app.request("/health", {}, env);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      status: "ok",
      service: "public-gateway",
      version: "0.1.0",
      env: "staging",
    });
  });

  it("permits requests without Origin, sets ACAO + Vary for allowlisted Origin, and rejects untrusted Origin with 403", async () => {
    const { env } = createMockServices();
    const app = createPublicApp({ now: () => FIXED_NOW, log: () => undefined });

    const noOrigin = await app.request("/health", {}, env);
    expect(noOrigin.status).toBe(200);
    expect(noOrigin.headers.get("access-control-allow-origin")).toBeNull();

    const allowed = await app.request("/health", { headers: { Origin: ALLOWED_ORIGIN } }, env);
    expect(allowed.status).toBe(200);
    expect(allowed.headers.get("access-control-allow-origin")).toBe(ALLOWED_ORIGIN);
    expect(allowed.headers.get("vary")).toBe("Origin");

    const preflight = await app.request(
      "/api/duas",
      { method: "OPTIONS", headers: { Origin: ALLOWED_ORIGIN } },
      env,
    );
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("access-control-allow-origin")).toBe(ALLOWED_ORIGIN);

    const untrusted = await app.request(
      "/health",
      { headers: { Origin: "https://evil.example" } },
      env,
    );
    expect(untrusted.status).toBe(403);
    const body = (await untrusted.json()) as { code: string };
    expect(body.code).toBe("FORBIDDEN");
  });
});

describe("public-gateway rate limiting & salted SHA-256 IP keys", () => {
  it("returns 429 RATE_LIMITED for write and read buckets and hashes client IP with salt", async () => {
    const { env } = createMockServices();
    const observedInputs: RateLimitInput[] = [];
    const app = createPublicApp({
      now: () => FIXED_NOW,
      log: () => undefined,
      rateLimiter: async (input) => {
        observedInputs.push(input);
        return { success: false };
      },
    });

    const writeRes = await app.request(
      "/api/duas",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Cf-Connecting-Ip": "203.0.113.42",
        },
        body: JSON.stringify({ category: "healing", text: "Ya Allah grant ease." }),
      },
      env,
    );
    expect(writeRes.status).toBe(429);
    expect(((await writeRes.json()) as { code: string }).code).toBe("RATE_LIMITED");

    const readRes = await app.request(
      "/api/watch?shard=emea",
      {
        headers: { "Cf-Connecting-Ip": "203.0.113.42" },
      },
      env,
    );
    expect(readRes.status).toBe(429);
    expect(((await readRes.json()) as { code: string }).code).toBe("RATE_LIMITED");

    expect(observedInputs).toHaveLength(2);
    expect(observedInputs[0]?.bucket).toBe("write");
    expect(observedInputs[1]?.bucket).toBe("read");

    const expectedKey = await sha256Hex("test-salt-value:203.0.113.42");
    expect(observedInputs[0]?.key).toBe(expectedKey);
    expect(observedInputs[0]?.key).toMatch(/^[0-9a-f]{64}$/);
    expect(observedInputs[0]?.key).not.toContain("203.0.113.42");
  });

  it("uses RL_PUBLIC_WRITE binding when no custom rateLimiter is provided", async () => {
    const { env } = createMockServices();
    const limitMock = vi.fn(async () => ({ success: false }));
    const boundEnv: PublicGatewayEnv = {
      ...env,
      RL_PUBLIC_WRITE: { limit: limitMock },
    };
    const app = createPublicApp({ now: () => FIXED_NOW, log: () => undefined });

    const res = await app.request(
      "/api/duas",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "Cf-Connecting-Ip": "198.51.100.7" },
        body: JSON.stringify({ category: "healing", text: "Ya Allah grant ease." }),
      },
      boundEnv,
    );
    expect(res.status).toBe(429);
    expect(limitMock).toHaveBeenCalledTimes(1);
  });
});

describe("public-gateway scrubbed logging & 503 UPSTREAM_UNAVAILABLE", () => {
  it("never logs raw IP, authorization, receiptToken, or dua text", async () => {
    const { env } = createMockServices();
    const logs: string[] = [];
    const secretReceipt = "thl_emea_very_secret_receipt_token_123456";
    const secretText = "My private sensitive dua content never logged";
    const app = createPublicApp({
      now: () => FIXED_NOW,
      generateId: () => "req-id-001",
      generateReceiptToken: () => secretReceipt,
      log: (line) => logs.push(line),
    });

    await app.request(
      "/api/duas",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Cf-Connecting-Ip": "203.0.113.99",
          Authorization: "Bearer super-secret-auth",
        },
        body: JSON.stringify({ category: "healing", text: secretText }),
      },
      env,
    );

    expect(logs).toHaveLength(1);
    const logLine = logs[0] ?? "";
    expect(logLine).not.toContain("203.0.113.99");
    expect(logLine).not.toContain("super-secret-auth");
    expect(logLine).not.toContain(secretReceipt);
    expect(logLine).not.toContain(secretText);

    const scrubbed = scrubLogPayload({
      requestId: "r1",
      authorization: "Bearer x",
      receiptToken: secretReceipt,
      text: secretText,
      ip: "1.2.3.4",
      email: "user@example.com",
    });
    expect(scrubbed).toEqual({ requestId: "r1" });
  });

  it("returns 503 UPSTREAM_UNAVAILABLE when RPC service binding is missing or throws", async () => {
    const app = createPublicApp({ now: () => FIXED_NOW, log: () => undefined });
    const missingBindingEnv: PublicGatewayEnv = {
      ENVIRONMENT: "staging",
      SERVICE_NAME: "public-gateway",
      ALLOWED_ORIGINS: ALLOWED_ORIGIN,
    };

    const missingRes = await app.request("/api/watch?shard=emea", {}, missingBindingEnv);
    expect(missingRes.status).toBe(503);
    expect(((await missingRes.json()) as { code: string }).code).toBe("UPSTREAM_UNAVAILABLE");

    const { env, duaService } = createMockServices();
    vi.mocked(duaService.listNightWatchFeed).mockRejectedValueOnce(new Error("RPC channel closed"));
    const failingRes = await app.request("/api/watch?shard=emea", {}, env);
    expect(failingRes.status).toBe(503);
    expect(((await failingRes.json()) as { code: string }).code).toBe("UPSTREAM_UNAVAILABLE");

    vi.mocked(duaService.listNightWatchFeed).mockRejectedValueOnce(
      new Error(AppError.notFound("Shard record missing").message),
    );
    const appErrRes = await app.request("/api/watch?shard=emea", {}, env);
    expect(appErrRes.status).toBe(404);
    expect(((await appErrRes.json()) as { code: string }).code).toBe("NOT_FOUND");
  });
});
