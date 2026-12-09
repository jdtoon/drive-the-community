import type { GuardianServiceRpc } from "@final-third/rpc-types";
import { exportJWK, generateKeyPair, type JWTVerifyGetKey, SignJWT } from "jose";
import { describe, expect, it, vi } from "vitest";
import { createOpsApp } from "../src/app.js";
import type { OpsGatewayEnv } from "../src/env.js";

const FIXED_NOW = new Date("2026-12-09T21:30:00.000Z");
const ACCESS_ISSUER = "https://final-third-ops.cloudflareaccess.com";
const ACCESS_AUD = "aud-ops-staging-test-tag";

async function createAuditorToken() {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const jwk = await exportJWK(publicKey);
  jwk.kid = "judge-key-1";
  const getKey: JWTVerifyGetKey = async () => publicKey;
  const nowSec = Math.floor(Date.now() / 1000);
  const jwt = await new SignJWT({
    email: "judge@buildgood.example",
    role: "auditor",
    groups: ["judge"],
  })
    .setProtectedHeader({ alg: "RS256", kid: "judge-key-1" })
    .setIssuer(ACCESS_ISSUER)
    .setAudience(ACCESS_AUD)
    .setSubject("judge-showcase-01")
    .setIssuedAt(nowSec - 60)
    .setExpirationTime(nowSec + 300)
    .sign(privateKey);

  return { getKey, jwt };
}

function createMockEnv() {
  const setRegionControl = vi.fn(async () => ({
    shard: "emea" as const,
    slowMode: true,
    slowModeSeconds: 120 as const,
    paused: false,
    reasonNote: "Should never be called by auditor",
    updatedBy: "sha256:mod",
    updatedAt: FIXED_NOW.toISOString(),
  }));

  const recordModDecision = vi.fn(async () => ({
    auditEventId: "evt_01",
    queueItemId: "q_01",
    duaId: "emea_01JTESTDUA0001" as const,
    shard: "emea" as const,
    resolution: "approve" as const,
    recordedAt: FIXED_NOW.toISOString(),
  }));

  const guardian: GuardianServiceRpc = {
    evaluateSubmission: vi.fn(),
    listReviewQueue: vi.fn(async () => ({ items: [], nextCursor: null })),
    recordModDecision,
    listAuditEvents: vi.fn(async () => ({
      items: [
        {
          eventId: "evt_ctrl_1",
          timestamp: FIXED_NOW.toISOString(),
          actorType: "moderator" as const,
          decision: "control_change" as const,
          reasonCode: "REGION_PAUSED",
          ruleOrModelVersion: "region-control-v1",
          shard: "emea" as const,
          textSha256: "a".repeat(64),
        },
      ],
      nextCursor: null,
    })),
    getTelemetrySummary: vi.fn(async () => ({
      approved: 42,
      softRejected: 5,
      flaggedReview: 2,
      crisisIntercept: 1,
      modApprove: 2,
      modRemove: 0,
      modCrisisHold: 1,
      windowStartIso: "2026-12-08T21:30:00.000Z",
      windowEndIso: FIXED_NOW.toISOString(),
    })),
    getRegionControls: vi.fn(async () => ({
      controls: {
        emea: {
          shard: "emea" as const,
          slowMode: true,
          slowModeSeconds: 30 as const,
          paused: false,
          reasonNote: "Night watch pacing",
          updatedBy: "sha256:mod",
          updatedAt: FIXED_NOW.toISOString(),
        },
        apac: {
          shard: "apac" as const,
          slowMode: false,
          slowModeSeconds: 0 as const,
          paused: false,
          reasonNote: "Normal operations",
          updatedBy: "system",
          updatedAt: "2026-12-07T00:00:00.000Z",
        },
        americas: {
          shard: "americas" as const,
          slowMode: false,
          slowModeSeconds: 0 as const,
          paused: false,
          reasonNote: "Normal operations",
          updatedBy: "system",
          updatedAt: "2026-12-07T00:00:00.000Z",
        },
      },
    })),
    setRegionControl,
  };

  const env: OpsGatewayEnv = {
    ENVIRONMENT: "staging",
    SERVICE_NAME: "ops-gateway",
    ALLOWED_ORIGINS: "https://ops.staging.final-third.example",
    ACCESS_AUD,
    ACCESS_ISSUER,
    GUARDIAN_SERVICE: guardian as unknown as OpsGatewayEnv["GUARDIAN_SERVICE"],
  };

  return { env, setRegionControl, recordModDecision };
}

describe("M4 Judge Audit Showcase read-only RBAC isolation", () => {
  it("allows auditor GET reads with Cache-Control: no-store and denies all write methods with 403", async () => {
    const { getKey, jwt } = await createAuditorToken();
    const { env, setRegionControl, recordModDecision } = createMockEnv();
    const app = createOpsApp({ now: () => FIXED_NOW, getKey, log: () => undefined });

    const authHeaders = { "Cf-Access-Jwt-Assertion": jwt };

    for (const path of [
      "/ops/api/session",
      "/ops/api/telemetry",
      "/ops/api/controls",
      "/ops/api/audit",
    ]) {
      const res = await app.request(path, { headers: authHeaders }, env);
      expect(res.status).toBe(200);
      expect(res.headers.get("cache-control")).toContain("no-store");
    }

    const writeChecks: readonly { method: string; path: string; body?: string }[] = [
      {
        method: "PUT",
        path: "/ops/api/controls/emea",
        body: JSON.stringify({
          slowMode: true,
          slowModeSeconds: 120,
          paused: true,
          reasonNote: "Unauthorized judge attempt",
        }),
      },
      {
        method: "POST",
        path: "/ops/api/queue/q_01/decision",
        body: JSON.stringify({
          duaId: "emea_01JTESTDUA0001",
          shard: "emea",
          resolution: "approve",
          reasonNote: "Unauthorized judge attempt",
        }),
      },
      {
        method: "PATCH",
        path: "/ops/api/controls/emea",
        body: JSON.stringify({ paused: true }),
      },
      {
        method: "DELETE",
        path: "/ops/api/controls/emea",
      },
    ];

    for (const check of writeChecks) {
      const res = await app.request(
        check.path,
        {
          method: check.method,
          headers: {
            ...authHeaders,
            ...(check.body !== undefined ? { "Content-Type": "application/json" } : {}),
          },
          ...(check.body !== undefined ? { body: check.body } : {}),
        },
        env,
      );
      expect(res.status).toBe(403);
      expect(res.headers.get("cache-control")).toContain("no-store");
      expect(((await res.json()) as { code: string }).code).toBe("FORBIDDEN");
    }

    expect(setRegionControl).not.toHaveBeenCalled();
    expect(recordModDecision).not.toHaveBeenCalled();
  });
});
