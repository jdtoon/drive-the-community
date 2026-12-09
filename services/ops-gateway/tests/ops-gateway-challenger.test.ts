import { AppError } from "@final-third/errors";
import type { DuaServiceRpc, GuardianServiceRpc } from "@final-third/rpc-types";
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { describe, expect, it, vi } from "vitest";
import { createOpsApp } from "../src/app.js";
import type { OpsGatewayEnv } from "../src/env.js";

const FIXED_NOW = new Date("2026-12-08T03:00:00.000Z");
const ACCESS_ISSUER = "https://drivethecommunity.cloudflareaccess.com";
const ACCESS_AUD = "final-third-ops-aud-001";
const ALLOWED_ORIGIN = "https://ops.thuluth.pages.dev";

function assertOpsSecurityAndVary(res: Response): void {
  expect(res.headers.get("cache-control")).toBe("no-store, no-cache, must-revalidate, private");
  expect(res.headers.get("pragma")).toBe("no-cache");
  expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  const vary = res.headers.get("vary") ?? "";
  expect(
    vary
      .split(",")
      .map((v) => v.trim().toLowerCase())
      .includes("cf-access-jwt-assertion"),
  ).toBe(true);
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function createMockOpsEnv(overrides?: Partial<OpsGatewayEnv>) {
  const unused = async () => {
    throw new Error("unused");
  };
  const guardianService: GuardianServiceRpc = {
    evaluateSubmission: vi.fn(unused),
    listReviewQueue: vi.fn<GuardianServiceRpc["listReviewQueue"]>(async () => ({
      items: [],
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
    listAuditEvents: vi.fn(async () => ({ items: [], nextCursor: null })),
    getTelemetrySummary: vi.fn<GuardianServiceRpc["getTelemetrySummary"]>(async () => ({
      approved: 5,
      softRejected: 1,
      flaggedReview: 2,
      crisisIntercept: 0,
      modApprove: 1,
      modRemove: 0,
      modCrisisHold: 0,
      windowStartIso: "2026-12-07T03:00:00.000Z",
      windowEndIso: FIXED_NOW.toISOString(),
    })),
    getRegionControls: vi.fn<GuardianServiceRpc["getRegionControls"]>(async () => {
      const base = {
        slowMode: false,
        slowModeSeconds: 0 as const,
        paused: false,
        reasonNote: "Normal operations",
        updatedBy: "system",
        updatedAt: FIXED_NOW.toISOString(),
      };
      return {
        controls: {
          emea: { shard: "emea", ...base },
          apac: { shard: "apac", ...base },
          americas: { shard: "americas", ...base },
        },
      };
    }),
    setRegionControl: vi.fn(async (input) => ({
      shard: input.shard,
      slowMode: input.slowMode,
      slowModeSeconds: input.slowModeSeconds ?? (input.slowMode ? 30 : 0),
      paused: input.paused,
      reasonNote: input.reasonNote,
      updatedBy: input.moderatorId,
      updatedAt: input.updatedAt,
    })),
  };

  const duaService: DuaServiceRpc = {
    submitApprovedDua: vi.fn(unused),
    submitHeldDua: vi.fn(unused),
    listNightWatchFeed: vi.fn(unused),
    recordAmeen: vi.fn(unused),
    getMyDuasByReceiptHashes: vi.fn(unused),
    deleteByReceiptHash: vi.fn(unused),
    flagDua: vi.fn(unused),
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
    RATE_LIMIT_SALT: "ops-challenger-salt",
    ACCESS_ISSUER,
    ACCESS_AUD,
    DUA_SERVICE: duaService as unknown as Service,
    GUARDIAN_SERVICE: guardianService as unknown as Service,
    ...overrides,
  };

  return { env, guardianService, duaService };
}

async function createAccessFixture() {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const jwk = await exportJWK(publicKey);
  jwk.kid = "challenger-key-1";
  jwk.alg = "RS256";
  jwk.use = "sig";
  const getKey = createLocalJWKSet({ keys: [jwk] });

  const signToken = async (opts?: {
    iss?: string;
    aud?: string;
    sub?: string;
    email?: string;
    omitSub?: boolean;
    omitEmail?: boolean;
    role?: string;
    groups?: string[];
    expOffsetSec?: number;
    signingKey?: CryptoKey;
  }): Promise<string> => {
    const nowSec = Math.floor(Date.now() / 1000);
    const claims: Record<string, unknown> = {};
    if (!opts?.omitEmail) {
      claims.email = opts?.email ?? "moderator@example.org";
    }
    if (opts?.role !== undefined) {
      claims.role = opts.role;
    }
    if (opts?.groups !== undefined) {
      claims.groups = opts.groups;
    }

    const builder = new SignJWT(claims)
      .setProtectedHeader({ alg: "RS256", kid: "challenger-key-1" })
      .setIssuer(opts?.iss ?? ACCESS_ISSUER)
      .setAudience(opts?.aud ?? ACCESS_AUD)
      .setIssuedAt(nowSec - 60)
      .setExpirationTime(nowSec + (opts?.expOffsetSec ?? 300));

    if (!opts?.omitSub) {
      builder.setSubject(opts?.sub ?? "mod-01");
    }

    return builder.sign(opts?.signingKey ?? privateKey);
  };

  return { getKey, signToken };
}

function encodeBase64UrlJson(value: unknown): string {
  return Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
}

describe("ops-gateway challenger probes: JWT, cookies & fail-closed auth", () => {
  it("rejects missing header/cookie with 401, no-store, and Vary: Cf-Access-Jwt-Assertion across all /ops/api/* routes", async () => {
    const { getKey } = await createAccessFixture();
    const { env } = createMockOpsEnv();
    const app = createOpsApp({ now: () => FIXED_NOW, getKey, log: () => undefined });

    const targets: Array<{ path: string; method: "GET" | "POST" | "PUT" }> = [
      { path: "/ops/api/queue", method: "GET" },
      { path: "/ops/api/queue/q_1/decision", method: "POST" },
      { path: "/ops/api/audit", method: "GET" },
      { path: "/ops/api/telemetry", method: "GET" },
      { path: "/ops/api/session", method: "GET" },
      { path: "/ops/api/controls", method: "GET" },
      { path: "/ops/api/controls/emea", method: "PUT" },
    ];

    for (const target of targets) {
      const res = await app.request(target.path, { method: target.method }, env);
      expect(res.status).toBe(401);
      assertOpsSecurityAndVary(res);
    }
  });

  it("extracts CF_Authorization across multiple/malformed cookies and rejects forged header precedence", async () => {
    const { getKey, signToken } = await createAccessFixture();
    const { env } = createMockOpsEnv();
    const app = createOpsApp({ now: () => FIXED_NOW, getKey, log: () => undefined });
    const jwt = await signToken({ sub: "cookie-mod-1" });

    // Multiple + malformed cookies with CF_Authorization in the middle
    const multiCookieRes = await app.request(
      "/ops/api/session",
      {
        headers: {
          Cookie: `malformed_segment; ; =bad; other_CF_Authorization=evil; CF_Authorization=; CF_Authorization=${jwt}; theme=obsidian`,
        },
      },
      env,
    );
    expect(multiCookieRes.status).toBe(200);
    assertOpsSecurityAndVary(multiCookieRes);

    // Empty Cf-Access-Jwt-Assertion header falls through to valid cookie
    const blankHeaderRes = await app.request(
      "/ops/api/session",
      {
        headers: {
          "Cf-Access-Jwt-Assertion": "   ",
          Cookie: `CF_Authorization=${jwt}`,
        },
      },
      env,
    );
    expect(blankHeaderRes.status).toBe(200);

    // Forged Cf-Access-Jwt-Assertion header MUST take precedence and fail closed (401), not fall back to cookie
    const forgedHeaderRes = await app.request(
      "/ops/api/session",
      {
        headers: {
          "Cf-Access-Jwt-Assertion": "forged.header.token",
          Cookie: `CF_Authorization=${jwt}`,
        },
      },
      env,
    );
    expect(forgedHeaderRes.status).toBe(401);
    assertOpsSecurityAndVary(forgedHeaderRes);

    // Cookie with empty CF_Authorization only -> 401
    const emptyCookieRes = await app.request(
      "/ops/api/session",
      { headers: { Cookie: "CF_Authorization=   ; foo=bar" } },
      env,
    );
    expect(emptyCookieRes.status).toBe(401);
    assertOpsSecurityAndVary(emptyCookieRes);
  });

  it("rejects alg:none, forged, expired, wrong-iss, wrong-aud, missing-subject JWTs, and comma-only ACCESS_AUD", async () => {
    const { getKey, signToken } = await createAccessFixture();
    const otherKeys = await generateKeyPair("RS256");
    const { env } = createMockOpsEnv({ ACCESS_AUD: `${ACCESS_AUD}, secondary-aud` });
    const app = createOpsApp({ now: () => FIXED_NOW, getKey, log: () => undefined });

    const nowSec = Math.floor(Date.now() / 1000);
    const algNoneToken = `${encodeBase64UrlJson({ alg: "none", typ: "JWT" })}.${encodeBase64UrlJson(
      {
        iss: ACCESS_ISSUER,
        aud: ACCESS_AUD,
        sub: "attacker",
        iat: nowSec - 10,
        exp: nowSec + 300,
      },
    )}.`;

    const validJwt = await signToken();
    const parts = validJwt.split(".");
    const tamperedPayloadToken = `${parts[0]}.${encodeBase64UrlJson({
      iss: ACCESS_ISSUER,
      aud: ACCESS_AUD,
      sub: "tampered",
      iat: nowSec - 10,
      exp: nowSec + 300,
    })}.${parts[2]}`;

    const badTokens = [
      algNoneToken,
      tamperedPayloadToken,
      await signToken({ signingKey: otherKeys.privateKey }),
      await signToken({ expOffsetSec: -5 }),
      await signToken({ iss: "https://other.cloudflareaccess.com" }),
      await signToken({ aud: "unlisted-aud" }),
      await signToken({ omitSub: true, omitEmail: true }),
      await signToken({ sub: "   ", email: "   " }),
    ];

    for (const token of badTokens) {
      const res = await app.request(
        "/ops/api/queue",
        { headers: { "Cf-Access-Jwt-Assertion": token } },
        env,
      );
      expect(res.status).toBe(401);
      assertOpsSecurityAndVary(res);
    }

    // Comma/whitespace-only ACCESS_AUD fails closed
    const { env: blankAudEnv } = createMockOpsEnv({ ACCESS_AUD: " ,  , " });
    const blankAudRes = await app.request(
      "/ops/api/queue",
      { headers: { "Cf-Access-Jwt-Assertion": validJwt } },
      blankAudEnv,
    );
    expect(blankAudRes.status).toBe(401);
    assertOpsSecurityAndVary(blankAudRes);

    // Empty ACCESS_ISSUER fails closed
    const { env: blankIssEnv } = createMockOpsEnv({ ACCESS_ISSUER: "   " });
    const blankIssRes = await app.request(
      "/ops/api/queue",
      { headers: { "Cf-Access-Jwt-Assertion": validJwt } },
      blankIssEnv,
    );
    expect(blankIssRes.status).toBe(401);
    assertOpsSecurityAndVary(blankIssRes);
  });
});

describe("ops-gateway challenger probes: role allowlist, CORS Vary, and error headers", () => {
  it("enforces case-insensitive email sha256 MODERATOR_SUBJECTS, fail-closed auditor reads/403 writes, and AUDITOR_SUBJECTS precedence", async () => {
    const { getKey, signToken } = await createAccessFixture();
    const modEmailHex = await sha256Hex("lead.mod@example.org");
    const modSubHex = await sha256Hex("CaseSensitiveSub-42");

    const { env, guardianService, duaService } = createMockOpsEnv({
      MODERATOR_SUBJECTS: `SHA256:${modEmailHex.toUpperCase()}, sha256:${modSubHex}`,
      AUDITOR_SUBJECTS: "forced-auditor@example.org",
    });
    const app = createOpsApp({ now: () => FIXED_NOW, getKey, log: () => undefined });

    // Mixed-case email matches lowercase sha256(email.toLowerCase()) even with uppercase SHA256: prefix
    const mixedCaseEmailJwt = await signToken({
      sub: "opaque-unrelated-sub",
      email: "Lead.Mod@Example.ORG",
    });
    const modRes = await app.request(
      "/ops/api/session",
      { headers: { "Cf-Access-Jwt-Assertion": mixedCaseEmailJwt } },
      env,
    );
    expect(modRes.status).toBe(200);
    expect(((await modRes.json()) as { role: string }).role).toBe("moderator");

    // Case-sensitive sub mismatch does not falsely grant moderator
    const wrongCaseSubJwt = await signToken({
      sub: "casesensitivesub-42",
      email: "someone-else@example.org",
    });
    const wrongSubRes = await app.request(
      "/ops/api/session",
      { headers: { "Cf-Access-Jwt-Assertion": wrongCaseSubJwt } },
      env,
    );
    expect(wrongSubRes.status).toBe(200);
    expect(((await wrongSubRes.json()) as { role: string }).role).toBe("auditor");

    // Unknown subject fails closed to auditor: 200 on all GET read routes, 403 on mutations
    const auditorJwt = await signToken({
      sub: "unknown-user-99",
      email: "observer@example.org",
      role: "admin",
    });
    for (const readPath of [
      "/ops/api/queue",
      "/ops/api/audit",
      "/ops/api/telemetry",
      "/ops/api/session",
      "/ops/api/controls",
    ]) {
      const readRes = await app.request(
        readPath,
        { headers: { "Cf-Access-Jwt-Assertion": auditorJwt } },
        env,
      );
      expect(readRes.status).toBe(200);
      assertOpsSecurityAndVary(readRes);
    }

    const audPost = await app.request(
      "/ops/api/queue/q_1/decision",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Cf-Access-Jwt-Assertion": auditorJwt,
        },
        body: JSON.stringify({
          duaId: "emea_01JABCDEF123456",
          shard: "emea",
          resolution: "approve",
          reasonNote: "Auditor write probe",
        }),
      },
      env,
    );
    expect(audPost.status).toBe(403);
    assertOpsSecurityAndVary(audPost);

    const audPut = await app.request(
      "/ops/api/controls/emea",
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Cf-Access-Jwt-Assertion": auditorJwt,
        },
        body: JSON.stringify({
          slowMode: true,
          paused: false,
          reasonNote: "Auditor control probe",
        }),
      },
      env,
    );
    expect(audPut.status).toBe(403);
    assertOpsSecurityAndVary(audPut);

    // groups: ["judge"] or AUDITOR_SUBJECTS forces auditor even if sub/email would match moderator
    const judgeGroupJwt = await signToken({
      sub: "CaseSensitiveSub-42",
      email: "lead.mod@example.org",
      groups: ["judge"],
    });
    const judgeSession = await app.request(
      "/ops/api/session",
      { headers: { "Cf-Access-Jwt-Assertion": judgeGroupJwt } },
      env,
    );
    expect(((await judgeSession.json()) as { role: string }).role).toBe("auditor");

    const forcedAuditorJwt = await signToken({
      sub: "CaseSensitiveSub-42",
      email: "forced-auditor@example.org",
      role: "moderator",
    });
    const forcedSession = await app.request(
      "/ops/api/session",
      { headers: { "Cf-Access-Jwt-Assertion": forcedAuditorJwt } },
      env,
    );
    expect(((await forcedSession.json()) as { role: string }).role).toBe("auditor");

    expect(guardianService.recordModDecision).not.toHaveBeenCalled();
    expect(duaService.resolveModerationItem).not.toHaveBeenCalled();
    expect(guardianService.setRegionControl).not.toHaveBeenCalled();
  });

  it("preserves Vary: Origin on OPTIONS preflight without Cf-Access-Jwt-Assertion", async () => {
    const { getKey } = await createAccessFixture();
    const { env } = createMockOpsEnv();
    const app = createOpsApp({ now: () => FIXED_NOW, getKey, log: () => undefined });

    const preflightRes = await app.request(
      "/ops/api/queue/q_1/decision",
      { method: "OPTIONS", headers: { Origin: ALLOWED_ORIGIN } },
      env,
    );
    expect(preflightRes.status).toBe(204);
    expect(preflightRes.headers.get("vary")).toBe("Origin");
    expect(preflightRes.headers.get("vary")).not.toContain("Cf-Access-Jwt-Assertion");
    expect(preflightRes.headers.get("cache-control")).toBe(
      "no-store, no-cache, must-revalidate, private",
    );

    const disallowedPreflight = await app.request(
      "/ops/api/queue",
      { method: "OPTIONS", headers: { Origin: "https://evil.example" } },
      env,
    );
    expect(disallowedPreflight.status).toBe(403);
    expect(disallowedPreflight.headers.get("vary") ?? "").not.toContain("Cf-Access-Jwt-Assertion");
  });

  it("carries Cache-Control: no-store and Vary: Cf-Access-Jwt-Assertion on 404, 400, 409, 429, and 503 responses", async () => {
    const { getKey, signToken } = await createAccessFixture();
    const { env, guardianService, duaService } = createMockOpsEnv();
    const app = createOpsApp({ now: () => FIXED_NOW, getKey, log: () => undefined });
    const jwt = await signToken({ sub: "mod-err-probe" });

    // 404 on unknown /ops/api/* route
    const notFoundRes = await app.request(
      "/ops/api/does-not-exist",
      { headers: { "Cf-Access-Jwt-Assertion": jwt } },
      env,
    );
    expect(notFoundRes.status).toBe(404);
    assertOpsSecurityAndVary(notFoundRes);

    // 400 on invalid query parameter
    const badQueryRes = await app.request(
      "/ops/api/queue?limit=0",
      { headers: { "Cf-Access-Jwt-Assertion": jwt } },
      env,
    );
    expect(badQueryRes.status).toBe(400);
    assertOpsSecurityAndVary(badQueryRes);

    // 400 on malformed JSON body
    const malformedJsonRes = await app.request(
      "/ops/api/queue/q_1/decision",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Cf-Access-Jwt-Assertion": jwt,
        },
        body: "{bad json",
      },
      env,
    );
    expect(malformedJsonRes.status).toBe(400);
    assertOpsSecurityAndVary(malformedJsonRes);

    // 409 propagated from guardianService.recordModDecision without calling duaService
    vi.mocked(guardianService.recordModDecision).mockRejectedValueOnce(
      new AppError({
        code: "VALIDATION_ERROR",
        status: 409,
        humanMessage: "Moderation queue item has already been resolved.",
      }),
    );
    const conflictRes = await app.request(
      "/ops/api/queue/q_1/decision",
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
          reasonNote: "Duplicate resolution probe",
        }),
      },
      env,
    );
    expect(conflictRes.status).toBe(409);
    assertOpsSecurityAndVary(conflictRes);
    expect(duaService.resolveModerationItem).not.toHaveBeenCalled();

    // 503 when GUARDIAN_SERVICE binding is missing
    const { env: missingServiceEnv } = createMockOpsEnv({ GUARDIAN_SERVICE: undefined });
    const missingBindingRes = await app.request(
      "/ops/api/telemetry",
      { headers: { "Cf-Access-Jwt-Assertion": jwt } },
      missingServiceEnv,
    );
    expect(missingBindingRes.status).toBe(503);
    assertOpsSecurityAndVary(missingBindingRes);

    // 503 when upstream throws unexpected non-AppError
    vi.mocked(guardianService.getTelemetrySummary).mockRejectedValueOnce(
      new Error("unexpected D1 failure"),
    );
    const upstreamErrRes = await app.request(
      "/ops/api/telemetry",
      { headers: { "Cf-Access-Jwt-Assertion": jwt } },
      env,
    );
    expect(upstreamErrRes.status).toBe(503);
    assertOpsSecurityAndVary(upstreamErrRes);

    // 429 rate limited response
    const limitedApp = createOpsApp({
      now: () => FIXED_NOW,
      getKey,
      log: () => undefined,
      rateLimiter: async () => ({ success: false }),
    });
    const rateLimitedRes = await limitedApp.request(
      "/ops/api/queue",
      { headers: { "Cf-Access-Jwt-Assertion": jwt } },
      env,
    );
    expect(rateLimitedRes.status).toBe(429);
    assertOpsSecurityAndVary(rateLimitedRes);
  });
});
