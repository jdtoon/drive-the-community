import { describe, expect, it } from "vitest";
import { createPublicApp } from "../src/app.js";
import { sha256Hex } from "../src/receipt.js";
import { createMockServices, FIXED_NOW, SAMPLE_SHA256 } from "./helpers.js";

describe("public-gateway POST /api/duas 4-branch outcomes", () => {
  it("handles approved -> 201, stores only sha256(receiptToken), and broadcasts arc", async () => {
    const { env, duaService, nightHubService } = createMockServices();
    const rawToken = "thl_apac_secret_token_0123456789abcdef";
    const expectedHash = await sha256Hex(rawToken);
    const app = createPublicApp({
      now: () => FIXED_NOW,
      generateId: () => "01JABCDEF123456",
      generateReceiptToken: () => rawToken,
      log: () => undefined,
    });

    const res = await app.request(
      "/api/duas",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: "healing",
          text: "Ya Allah grant ease and peace to our families.",
          cityLabel: "Jakarta",
          lat: -6.2088,
          lon: 106.8456,
        }),
      },
      env,
    );

    expect(res.status).toBe(201);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body).toEqual({
      status: "approved",
      duaId: "apac_01JABCDEF123456",
      shard: "apac",
      receiptToken: rawToken,
      expiresAt: "2026-12-10T03:00:00.000Z",
    });

    expect(duaService.submitApprovedDua).toHaveBeenCalledWith(
      expect.objectContaining({
        duaId: "apac_01JABCDEF123456",
        shard: "apac",
        receiptHash: expectedHash,
      }),
    );
    expect(nightHubService.broadcastDuaArc).toHaveBeenCalledTimes(1);
  });

  it("handles flagged_review -> 202, calls submitHeldDua without globe broadcast", async () => {
    const { env, duaService, nightHubService } = createMockServices({
      evaluateOutput: {
        kind: "flagged_review",
        normalizedText: "Ya Allah guide us through this hard test.",
        reasonCode: "BORDERLINE_TONE",
        ruleOrModelVersion: "workers-ai-v1",
        auditEventId: "evt_hold_1",
      },
    });
    const rawToken = "thl_emea_held_token_0123456789abcdef";
    const expectedHash = await sha256Hex(rawToken);
    const app = createPublicApp({
      now: () => FIXED_NOW,
      generateId: () => "01JHELD123456",
      generateReceiptToken: () => rawToken,
      log: () => undefined,
    });

    const res = await app.request(
      "/api/duas",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: "guidance",
          text: "Ya Allah guide us through this hard test.",
          lon: 28.0473,
        }),
      },
      env,
    );

    expect(res.status).toBe(202);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.status).toBe("flagged_review");
    expect(body.duaId).toBe("emea_01JHELD123456");
    expect(body.receiptToken).toBe(rawToken);
    expect(duaService.submitHeldDua).toHaveBeenCalledWith(
      expect.objectContaining({
        receiptHash: expectedHash,
        auditEventId: "evt_hold_1",
      }),
    );
    expect(nightHubService.broadcastDuaArc).not.toHaveBeenCalled();
  });

  it("handles soft_rejected -> 422 with zero persistence", async () => {
    const { env, duaService, nightHubService } = createMockServices({
      evaluateOutput: {
        kind: "soft_rejected",
        reasonCode: "URL_DISALLOWED",
        guidance: "Please remove links from your dua.",
        ruleOrModelVersion: "adab-rules-v1.0.0",
      },
    });
    const app = createPublicApp({ now: () => FIXED_NOW, log: () => undefined });

    const res = await app.request(
      "/api/duas",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: "healing",
          text: "Visit https://spam.example for relief.",
        }),
      },
      env,
    );

    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({
      status: "soft_rejected",
      reasonCode: "URL_DISALLOWED",
      guidance: "Please remove links from your dua.",
    });
    expect(duaService.submitApprovedDua).not.toHaveBeenCalled();
    expect(duaService.submitHeldDua).not.toHaveBeenCalled();
    expect(nightHubService.broadcastDuaArc).not.toHaveBeenCalled();
  });

  it("handles crisis_intercept -> 200 with zero persistence", async () => {
    const { env, duaService, nightHubService } = createMockServices({
      evaluateOutput: {
        kind: "crisis_intercept",
        reasonCode: "CRISIS_KEYWORD_MATCH",
        ruleOrModelVersion: "adab-rules-v1.0.0",
      },
    });
    const app = createPublicApp({ now: () => FIXED_NOW, log: () => undefined });

    const res = await app.request(
      "/api/duas",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: "quiet_struggle",
          text: "I am in severe distress and need help.",
        }),
      },
      env,
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      status: "crisis_intercept",
      reasonCode: "CRISIS_KEYWORD_MATCH",
    });
    expect(duaService.submitApprovedDua).not.toHaveBeenCalled();
    expect(duaService.submitHeldDua).not.toHaveBeenCalled();
    expect(nightHubService.broadcastDuaArc).not.toHaveBeenCalled();
  });
});

describe("public-gateway watch, ameen, flag, receipts, qiyam, globe & WS routes", () => {
  it("serves watch feed, ameen, flag, my-duas lookup, delete, qiyam content, and globe snapshot", async () => {
    const { env, duaService, nightHubService } = createMockServices();
    const app = createPublicApp({ now: () => FIXED_NOW, log: () => undefined });

    const watchRes = await app.request("/api/watch?shard=emea&limit=10", {}, env);
    expect(watchRes.status).toBe(200);
    expect(duaService.listNightWatchFeed).toHaveBeenCalledWith(
      expect.objectContaining({ shard: "emea", limit: 10 }),
    );

    const ameenRes = await app.request(
      "/api/duas/emea_01JABCDEF123456/ameen",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          watcherCityLabel: "Detroit",
          watcherLat: 42.33,
          watcherLon: -83.05,
        }),
      },
      env,
    );
    expect(ameenRes.status).toBe(200);
    expect(nightHubService.broadcastAmeenArc).toHaveBeenCalledTimes(1);

    const flagRes = await app.request(
      "/api/duas/emea_01JABCDEF123456/flag",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "spam" }),
      },
      env,
    );
    expect(flagRes.status).toBe(200);
    expect(duaService.flagDua).toHaveBeenCalledWith(
      expect.objectContaining({ duaId: "emea_01JABCDEF123456", shard: "emea", reason: "spam" }),
    );

    const lookupRes = await app.request(
      "/api/my-duas/lookup?shard=emea",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ receiptHashes: [SAMPLE_SHA256] }),
      },
      env,
    );
    expect(lookupRes.status).toBe(200);

    const deleteRes = await app.request(
      "/api/duas/emea_01JABCDEF123456",
      {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ receiptHash: SAMPLE_SHA256 }),
      },
      env,
    );
    expect(deleteRes.status).toBe(200);
    expect(((await deleteRes.json()) as { deleted: boolean }).deleted).toBe(true);

    const qiyamRes = await app.request("/api/qiyam/content?tab=quran&limit=5", {}, env);
    expect(qiyamRes.status).toBe(200);
    const qiyamBody = (await qiyamRes.json()) as { passages: { passages: unknown[] } };
    expect(qiyamBody.passages.passages).toHaveLength(1);

    const snapRes = await app.request("/api/globe/snapshot?shard=emea", {}, env);
    expect(snapRes.status).toBe(200);
    expect(((await snapRes.json()) as { totalLightsAwake: number }).totalLightsAwake).toBe(42);
  });

  it("rejects invalid /api/globe/ws requests and forwards valid WebSocket upgrade to NIGHT_HUB_SERVICE", async () => {
    const { env, nightHubService } = createMockServices();
    const app = createPublicApp({ now: () => FIXED_NOW, log: () => undefined });

    const noUpgrade = await app.request("/api/globe/ws?shard=emea", {}, env);
    expect(noUpgrade.status).toBe(400);

    const badShard = await app.request(
      "/api/globe/ws?shard=invalid",
      { headers: { Upgrade: "websocket" } },
      env,
    );
    expect(badShard.status).toBe(400);
    expect(((await badShard.json()) as { code: string }).code).toBe("SHARD_ROUTING_ERROR");

    const validWs = await app.request(
      "/api/globe/ws?shard=emea",
      { headers: { Upgrade: "websocket" } },
      env,
    );
    expect(validWs.status).toBe(200);
    expect(validWs.headers.get("x-ws-forwarded")).toBe("true");
    expect(nightHubService.fetch).toHaveBeenCalledTimes(1);
  });

  it("normalizes ?region= fallback into ?shard= and forwards coarse city params on /api/globe/ws", async () => {
    const { env, nightHubService } = createMockServices();
    const app = createPublicApp({ now: () => FIXED_NOW, log: () => undefined });

    const invalidOverride = await app.request(
      "/api/globe/ws?shard=invalid&region=emea",
      { headers: { Upgrade: "websocket" } },
      env,
    );
    expect(invalidOverride.status).toBe(400);
    expect(((await invalidOverride.json()) as { code: string }).code).toBe("SHARD_ROUTING_ERROR");

    const invalidRegion = await app.request(
      "/api/globe/ws?region=unknown",
      { headers: { Upgrade: "websocket" } },
      env,
    );
    expect(invalidRegion.status).toBe(400);
    expect(((await invalidRegion.json()) as { code: string }).code).toBe("SHARD_ROUTING_ERROR");

    const regionWs = await app.request(
      "/api/globe/ws?region=apac&cityLabel=Jakarta&lat=-6.2088&lon=106.8456",
      { headers: { Upgrade: "websocket" } },
      env,
    );
    expect(regionWs.status).toBe(200);
    expect(nightHubService.fetch).toHaveBeenCalledTimes(1);

    const forwardedReq = nightHubService.fetch.mock.calls[0]?.[0];
    expect(forwardedReq).toBeDefined();
    if (forwardedReq !== undefined) {
      const forwardedUrl = new URL(forwardedReq.url);
      expect(forwardedUrl.searchParams.get("shard")).toBe("apac");
      expect(forwardedUrl.searchParams.get("cityLabel")).toBe("Jakarta");
      expect(forwardedUrl.searchParams.get("lat")).toBe("-6.2088");
      expect(forwardedUrl.searchParams.get("lon")).toBe("106.8456");
      expect(forwardedReq.headers.get("upgrade")).toBe("websocket");
    }
  });
});
