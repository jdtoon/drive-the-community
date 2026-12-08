import type { DuaServiceRpc, GuardianServiceRpc } from "@final-third/rpc-types";
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { describe, expect, it, vi } from "vitest";
import { createOpsApp } from "../src/app.js";
import type { OpsGatewayEnv } from "../src/env.js";
import { scrubLogPayload } from "../src/logger.js";

const FIXED_NOW = new Date("2026-12-08T03:00:00.000Z");
const ACCESS_ISSUER = "https://drivethecommunity.cloudflareaccess.com";
const ACCESS_AUD = "final-third-ops-aud-001";
const ALLOWED_ORIGIN = "https://ops.thuluth.pages.dev";

function assertOpsSecurityHeaders(res: Response): void {
  expect(res.headers.get("cache-control")).toBe("no-store, no-cache, must-revalidate, private");
  expect(res.headers.get("pragma")).toBe("no-cache");
  expect(res.headers.get("x-content-type-options")).toBe("nosniff");
}

function createMockOpsEnv(overrides?: Partial<OpsGatewayEnv>) {
  const guardianService: GuardianServiceRpc = {
    evaluateSubmission: vi.fn(async () => {
      throw new Error("unused");
    }),
    listReviewQueue: vi.fn<GuardianServiceRpc["listReviewQueue"]>(async () => ({
      items: [
        {
          id: "q_01JXYZ",
          duaId: "emea_01JABCDEF123456",
          shard: "emea",
          category: "guidance",
          text: "Ya Allah guide us through this test.",
          triggerSource: "ai_flagged",
          reasonCode: "BORDERLINE_TONE",
          ruleOrModelVersion: "workers-ai-v1",
          textSha256: "b".repeat(64),
          status: "pending",
          createdAt: FIXED_NOW.toISOString(),
        },
      ],
      nextCursor: null,
    })),
    recordModDecision: vi.fn(async (input) => ({
      auditEventId: "evt_mod_1",
      queueItemId: input.queueItemId,
      duaId: input.duaId,
      shard: input.shard,
      resolution: input.resolution,
      recordedAt: input.decidedAt,
    })),
    listAuditEvents: vi.fn(async () => ({
      items: [],
      nextCursor: null,
    })),
    getRegionControls: vi.fn<GuardianServiceRpc["getRegionControls"]>(async () => ({
      controls: {
        emea: {
          shard: "emea",
          slowMode: false,
          paused: false,
          reasonNote: "Normal operations",
          updatedBy: "system",
          updatedAt: FIXED_NOW.toISOString(),
        },
        apac: {
          shard: "apac",
          slowMode: false,
          paused: false,
          reasonNote: "Normal operations",
          updatedBy: "system",
          updatedAt: FIXED_NOW.toISOString(),
        },
        americas: {
          shard: "americas",
          slowMode: false,
          paused: false,
          reasonNote: "Normal operations",
          updatedBy: "system",
          updatedAt: FIXED_NOW.toISOString(),
        },
      },
    })),
    setRegionControl: vi.fn(async (input) => ({
      shard: input.shard,
      slowMode: input.slowMode,
      paused: input.paused,
      reasonNote: input.reasonNote,
      updatedBy: input.moderatorId,
      updatedAt: input.updatedAt,
    })),
  };

  const duaService: DuaServiceRpc = {
    submitApprovedDua: vi.fn(async () => {
      throw new Error("unused");
    }),
    submitHeldDua: vi.fn(async () => {
      throw new Error("unused");
    }),
    listNightWatchFeed: vi.fn(async () => {
      throw new Error("unused");
    }),
    recordAmeen: vi.fn(async () => {
      throw new Error("unused");
    }),
    getMyDuasByReceiptHashes: vi.fn(async () => {
      throw new Error("unused");
    }),
    deleteByReceiptHash: vi.fn(async () => {
      throw new Error("unused");
    }),
    flagDua: vi.fn(async () => {
      throw new Error("unused");
    }),
    resolveModerationItem: vi.fn(async (input) => ({
      duaId: input.duaId,
      shard: input.shard,
      resolution: input.resolution,
      resolved: true,
    })),
  };

  const env: OpsGatewayEnv = {
    ENVIRONMENT: "staging",
    SERVICE_NAME: "ops-gateway",
    ALLOWED_ORIGINS: ALLOWED_ORIGIN,
    RATE_LIMIT_SALT: "ops-test-salt",
    ACCESS_ISSUER,
    ACCESS_AUD,
    DUA_SERVICE: duaService as unknown as Service,
    GUARDIAN_SERVICE: guardianService as unknown as Service,
    ...overrides,
  };

  return { env, guardianService, duaService };
}

async function createAccessKeyFixture() {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const jwk = await exportJWK(publicKey);
  jwk.kid = "access-key-1";
  jwk.alg = "RS256";
  jwk.use = "sig";
  const getKey = createLocalJWKSet({ keys: [jwk] });

  const signToken = async (opts?: {
    iss?: string;
    aud?: string;
    sub?: string;
    expOffsetSec?: number;
    signingKey?: CryptoKey;
  }): Promise<string> => {
    const nowSec = Math.floor(Date.now() / 1000);
    return new SignJWT({ email: "moderator@example.org" })
      .setProtectedHeader({ alg: "RS256", kid: "access-key-1" })
      .setIssuer(opts?.iss ?? ACCESS_ISSUER)
      .setAudience(opts?.aud ?? ACCESS_AUD)
      .setSubject(opts?.sub ?? "mod-01")
      .setIssuedAt(nowSec - 60)
      .setExpirationTime(nowSec + (opts?.expOffsetSec ?? 300))
      .sign(opts?.signingKey ?? privateKey);
  };

  return { getKey, signToken };
}

describe("ops-gateway /health, security headers & fail-closed CORS", () => {
  it("returns 200 /health with Cache-Control: no-store and nosniff", async () => {
    const { env } = createMockOpsEnv();
    const app = createOpsApp({ now: () => FIXED_NOW, log: () => undefined });

    const res = await app.request("/health", {}, env);
    expect(res.status).toBe(200);
    assertOpsSecurityHeaders(res);
    expect(await res.json()).toEqual({
      status: "ok",
      service: "ops-gateway",
      version: "0.1.0",
      env: "staging",
    });
  });

  it("enforces fail-closed CORS and security headers on OPTIONS and 403 responses", async () => {
    const { env } = createMockOpsEnv();
    const app = createOpsApp({ now: () => FIXED_NOW, log: () => undefined });

    const preflightAllowed = await app.request(
      "/ops/api/queue",
      { method: "OPTIONS", headers: { Origin: ALLOWED_ORIGIN } },
      env,
    );
    expect(preflightAllowed.status).toBe(204);
    assertOpsSecurityHeaders(preflightAllowed);
    expect(preflightAllowed.headers.get("access-control-allow-origin")).toBe(ALLOWED_ORIGIN);
    expect(preflightAllowed.headers.get("vary")).toBe("Origin");

    const preflightNoOrigin = await app.request("/ops/api/queue", { method: "OPTIONS" }, env);
    expect(preflightNoOrigin.status).toBe(204);
    assertOpsSecurityHeaders(preflightNoOrigin);

    const untrusted = await app.request(
      "/health",
      { headers: { Origin: "https://untrusted.example" } },
      env,
    );
    expect(untrusted.status).toBe(403);
    assertOpsSecurityHeaders(untrusted);
    expect(((await untrusted.json()) as { code: string }).code).toBe("FORBIDDEN");
  });
});

describe("ops-gateway Cloudflare Access JWT verification & /ops/api/* routes", () => {
  it("fails closed with 401 and no-store when JWT is missing, ACCESS_AUD is empty, or JWT is invalid", async () => {
    const { getKey, signToken } = await createAccessKeyFixture();
    const otherPair = await generateKeyPair("RS256");
    const app = createOpsApp({ now: () => FIXED_NOW, getKey, log: () => undefined });
    const { env } = createMockOpsEnv();

    // Missing JWT
    const missingRes = await app.request("/ops/api/queue", {}, env);
    expect(missingRes.status).toBe(401);
    assertOpsSecurityHeaders(missingRes);

    // Empty ACCESS_AUD fails closed even with otherwise valid JWT
    const validJwt = await signToken();
    const { env: noAudEnv } = createMockOpsEnv({ ACCESS_AUD: "" });
    const noAudRes = await app.request(
      "/ops/api/queue",
      { headers: { "Cf-Access-Jwt-Assertion": validJwt } },
      noAudEnv,
    );
    expect(noAudRes.status).toBe(401);
    assertOpsSecurityHeaders(noAudRes);

    // Wrong audience
    const wrongAudJwt = await signToken({ aud: "wrong-audience" });
    const wrongAudRes = await app.request(
      "/ops/api/queue",
      { headers: { "Cf-Access-Jwt-Assertion": wrongAudJwt } },
      env,
    );
    expect(wrongAudRes.status).toBe(401);
    assertOpsSecurityHeaders(wrongAudRes);

    // Wrong issuer
    const wrongIssJwt = await signToken({ iss: "https://evil-issuer.example" });
    const wrongIssRes = await app.request(
      "/ops/api/queue",
      { headers: { "Cf-Access-Jwt-Assertion": wrongIssJwt } },
      env,
    );
    expect(wrongIssRes.status).toBe(401);
    assertOpsSecurityHeaders(wrongIssRes);

    // Expired JWT
    const expiredJwt = await signToken({ expOffsetSec: -120 });
    const expiredRes = await app.request(
      "/ops/api/queue",
      { headers: { "Cf-Access-Jwt-Assertion": expiredJwt } },
      env,
    );
    expect(expiredRes.status).toBe(401);
    assertOpsSecurityHeaders(expiredRes);

    // Invalid signature
    const badSigJwt = await signToken({ signingKey: otherPair.privateKey });
    const badSigRes = await app.request(
      "/ops/api/queue",
      { headers: { "Cf-Access-Jwt-Assertion": badSigJwt } },
      env,
    );
    expect(badSigRes.status).toBe(401);
    assertOpsSecurityHeaders(badSigRes);
  });

  it("authorizes valid RS256 Access JWT across all /ops/api/* endpoints with no-store headers", async () => {
    const { getKey, signToken } = await createAccessKeyFixture();
    const { env, guardianService, duaService } = createMockOpsEnv();
    const app = createOpsApp({ now: () => FIXED_NOW, getKey, log: () => undefined });
    const jwt = await signToken({ sub: "mod-verified-7" });

    const queueRes = await app.request(
      "/ops/api/queue?shard=emea&status=pending",
      { headers: { "Cf-Access-Jwt-Assertion": jwt } },
      env,
    );
    expect(queueRes.status).toBe(200);
    assertOpsSecurityHeaders(queueRes);

    const decisionRes = await app.request(
      "/ops/api/queue/q_01JXYZ/decision",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Cf-Access-Jwt-Assertion": jwt,
        },
        body: JSON.stringify({
          duaId: "emea_01JABCDEF123456",
          shard: "emea",
          resolution: "approve",
          reasonNote: "Confirmed sincere supplication after review.",
        }),
      },
      env,
    );
    expect(decisionRes.status).toBe(200);
    assertOpsSecurityHeaders(decisionRes);
    expect(guardianService.recordModDecision).toHaveBeenCalledWith(
      expect.objectContaining({ moderatorId: "mod-verified-7", resolution: "approve" }),
    );
    expect(duaService.resolveModerationItem).toHaveBeenCalledWith(
      expect.objectContaining({ moderatorId: "mod-verified-7", resolution: "approve" }),
    );

    const auditRes = await app.request(
      "/ops/api/audit?shard=emea",
      { headers: { Cookie: `CF_Authorization=${jwt}` } },
      env,
    );
    expect(auditRes.status).toBe(200);
    assertOpsSecurityHeaders(auditRes);

    const controlsGetRes = await app.request(
      "/ops/api/controls",
      { headers: { "Cf-Access-Jwt-Assertion": jwt } },
      env,
    );
    expect(controlsGetRes.status).toBe(200);
    assertOpsSecurityHeaders(controlsGetRes);

    const controlsPutRes = await app.request(
      "/ops/api/controls/emea",
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Cf-Access-Jwt-Assertion": jwt,
        },
        body: JSON.stringify({
          slowMode: true,
          paused: false,
          reasonNote: "Enabling brief slow-mode for flood mitigation.",
        }),
      },
      env,
    );
    expect(controlsPutRes.status).toBe(200);
    assertOpsSecurityHeaders(controlsPutRes);
    expect(guardianService.setRegionControl).toHaveBeenCalledWith(
      expect.objectContaining({ shard: "emea", slowMode: true, moderatorId: "mod-verified-7" }),
    );
  });
});

describe("ops-gateway scrubbed logger", () => {
  it("never logs Cf-Access-Jwt-Assertion, authorization, cookie, or moderator identity", async () => {
    const { getKey, signToken } = await createAccessKeyFixture();
    const { env } = createMockOpsEnv();
    const logs: string[] = [];
    const app = createOpsApp({
      now: () => FIXED_NOW,
      getKey,
      log: (line) => logs.push(line),
    });
    const jwt = await signToken({ sub: "mod-secret-identity" });

    await app.request(
      "/ops/api/controls",
      {
        headers: {
          "Cf-Access-Jwt-Assertion": jwt,
          Authorization: "Bearer raw-auth-secret",
          Cookie: `CF_Authorization=${jwt}`,
        },
      },
      env,
    );

    expect(logs).toHaveLength(1);
    const logLine = logs[0] ?? "";
    expect(logLine).not.toContain(jwt);
    expect(logLine).not.toContain("raw-auth-secret");
    expect(logLine).not.toContain("mod-secret-identity");

    const scrubbed = scrubLogPayload({
      requestId: "req-ops-1",
      "Cf-Access-Jwt-Assertion": jwt,
      authorization: "Bearer raw-auth-secret",
      cookie: `CF_Authorization=${jwt}`,
      moderatorId: "mod-secret-identity",
      sub: "mod-secret-identity",
      email: "mod@example.org",
    });
    expect(scrubbed).toEqual({ requestId: "req-ops-1" });
  });
});
