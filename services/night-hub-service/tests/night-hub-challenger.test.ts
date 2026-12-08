import type { GlobePresenceSnapshot, GlobeRecentArc } from "@final-third/rpc-types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createNightHubTestHarness,
  FIXED_NOW,
  installCloudflareRuntimeMocks,
  type MockSocket,
} from "./do-harness.js";

vi.mock("cloudflare:workers", () => ({
  WorkerEntrypoint: class {
    protected readonly ctx: unknown;
    protected readonly env: unknown;

    constructor(ctx: unknown, env: unknown) {
      this.ctx = ctx;
      this.env = env;
    }
  },
  DurableObject: class {
    protected readonly ctx: unknown;
    protected readonly env: unknown;

    constructor(ctx: unknown, env: unknown) {
      this.ctx = ctx;
      this.env = env;
    }
  },
}));

interface WsFrame {
  kind: string;
  snapshot?: GlobePresenceSnapshot;
  recentArcs?: GlobeRecentArc[];
  arc?: GlobeRecentArc;
  ts?: string;
}

describe("NightHubService & NightBandHub Gate 2 Challenger Probes", () => {
  let restoreGlobals: () => void;
  let harness: Awaited<ReturnType<typeof createNightHubTestHarness>>;

  beforeEach(async () => {
    restoreGlobals = installCloudflareRuntimeMocks();
    harness = await createNightHubTestHarness({ now: () => FIXED_NOW });
  });

  afterEach(() => {
    harness.closeAll();
    restoreGlobals();
  });

  it("handles WebSocket 2048-byte boundaries, binary ArrayBuffers, malformed JSON, invalid coordinates, and rapid error/close cleanup", async () => {
    const res = (await harness.service.fetch(
      new Request("https://internal/api/globe/ws?shard=emea&cityLabel=Makkah&lat=95&lon=-185", {
        headers: { Upgrade: "websocket" },
      }),
    )) as Response & { webSocket: MockSocket };
    expect(res.status).toBe(101);
    const client = res.webSocket;
    const serverWs = harness.getState("emea").getWebSockets()[0];
    expect(serverWs).toBeDefined();
    if (serverWs === undefined) return;

    // Out-of-bounds URL coordinates fall back safely to curated Makkah coords
    const initialSnapshot = client.parsedReceived<WsFrame>()[0]?.snapshot;
    expect(initialSnapshot?.beacons[0]).toEqual({
      cityLabel: "Makkah",
      shard: "emea",
      lat: 21.4225,
      lon: 39.8262,
      activeCount: 1,
    });

    const hub = harness.getHub("emea");

    // Exact 2048-byte UTF-8 ping payload is accepted
    const basePing = JSON.stringify({ kind: "ping", pad: "" });
    const padLen = 2048 - new TextEncoder().encode(basePing).byteLength;
    const exact2048 = JSON.stringify({ kind: "ping", pad: "a".repeat(padLen) });
    expect(new TextEncoder().encode(exact2048).byteLength).toBe(2048);
    await hub.webSocketMessage(serverWs, exact2048);
    expect(client.parsedReceived<WsFrame>().at(-1)).toEqual({
      kind: "pong",
      ts: FIXED_NOW.toISOString(),
    });

    // Valid UTF-8 ArrayBuffer <= 2048 bytes is handled
    const pingBuffer = new TextEncoder().encode(JSON.stringify({ kind: "ping" })).buffer;
    await hub.webSocketMessage(serverWs, pingBuffer);
    expect(client.parsedReceived<WsFrame>().at(-1)?.kind).toBe("pong");

    const countBeforeInvalid = client.receivedMessages.length;

    // 2049-byte ASCII, >2048-byte multi-byte UTF-8 (char length < 2048), and >2048-byte ArrayBuffer are ignored
    await hub.webSocketMessage(serverWs, "a".repeat(2049));
    await hub.webSocketMessage(serverWs, "🌙".repeat(513)); // 513 * 4 = 2052 bytes, string.length = 1026
    await hub.webSocketMessage(serverWs, new Uint8Array(2049).buffer);

    // Non-JSON binary ArrayBuffer & malformed JSON frames are ignored
    await hub.webSocketMessage(serverWs, new Uint8Array([0xff, 0xfe, 0x00, 0x80, 0x81]).buffer);
    await hub.webSocketMessage(serverWs, "{not-json");
    await hub.webSocketMessage(serverWs, "");
    await hub.webSocketMessage(serverWs, "null");
    await hub.webSocketMessage(serverWs, JSON.stringify({ kind: "unknown" }));

    // Invalid presence coordinates over WS are rejected without modifying state or broadcasting
    await hub.webSocketMessage(
      serverWs,
      JSON.stringify({ kind: "presence", cityLabel: "BadLat", lat: 90.001, lon: 10 }),
    );
    await hub.webSocketMessage(
      serverWs,
      JSON.stringify({ kind: "presence", cityLabel: "BadLon", lat: 10, lon: -180.001 }),
    );
    await hub.webSocketMessage(
      serverWs,
      JSON.stringify({ kind: "presence", cityLabel: "StrLat", lat: "21.4", lon: 39.8 }),
    );

    expect(client.receivedMessages.length).toBe(countBeforeInvalid);
    expect((await hub.getRegionSnapshot()).beacons[0]?.cityLabel).toBe("Makkah");

    // Partial invalid URL coords (?lat=25&lon=999) fall back to curated/shard anchor
    const resPartial = (await harness.service.fetch(
      new Request("https://internal/api/globe/ws?shard=emea&cityLabel=CustomSpot&lat=25&lon=999", {
        headers: { Upgrade: "websocket" },
      }),
    )) as Response & { webSocket: MockSocket };
    const partialSnap = resPartial.webSocket.parsedReceived<WsFrame>()[0]?.snapshot;
    const customBeacon = partialSnap?.beacons.find((b) => b.cityLabel === "CustomSpot");
    expect(customBeacon).toMatchObject({
      cityLabel: "CustomSpot",
      shard: "emea",
      lat: 21.4225,
      lon: 39.8262,
    });

    // Rapid disconnect + error + duplicate close cleanup decrements counts accurately to 0
    const extraClients: MockSocket[] = [resPartial.webSocket];
    for (let i = 0; i < 3; i += 1) {
      const r = (await harness.service.fetch(
        new Request(`https://internal/api/globe/ws?shard=emea&cityLabel=Cairo`, {
          headers: { Upgrade: "websocket" },
        }),
      )) as Response & { webSocket: MockSocket };
      extraClients.push(r.webSocket);
    }
    expect((await hub.getRegionSnapshot()).totalLightsAwake).toBe(5);

    const openSockets = [...harness.getState("emea").getWebSockets()];
    // Error then duplicate close on socket 1, concurrent close with out-of-range code on others
    await hub.webSocketError(openSockets[1] as WebSocket, new Error("reset"));
    await hub.webSocketClose(openSockets[1] as WebSocket, 1005, "after-error", false);
    await Promise.all([
      hub.webSocketClose(openSockets[2] as WebSocket, 999, "bad-code", false),
      hub.webSocketClose(openSockets[3] as WebSocket, 1001, "going-away", true),
      hub.webSocketError(openSockets[4] as WebSocket, "network-drop"),
    ]);

    const remainingSnap = await hub.getRegionSnapshot();
    expect(remainingSnap.totalLightsAwake).toBe(1);
    expect(remainingSnap.activeCitiesCount).toBe(1);
    expect(client.parsedReceived<WsFrame>().at(-1)?.snapshot?.totalLightsAwake).toBe(1);

    await hub.webSocketClose(openSockets[0] as WebSocket, 1000, "done", true);
    const emptySnap = await hub.getRegionSnapshot();
    expect(emptySnap.totalLightsAwake).toBe(0);
    expect(emptySnap.activeCitiesCount).toBe(0);
    expect(emptySnap.beacons).toEqual([]);
  });

  it("deduplicates zero-length arcs and falls back to shard anchors when coordinates are omitted", async () => {
    // Makkah -> Makkah on emea -> distinct peer Cairo
    await harness.service.broadcastDuaArc({
      duaId: "emea_01JCHAL0000001",
      shard: "emea",
      category: "healing",
      originCityLabel: "Makkah",
      targetShard: "emea",
      targetCityLabel: "Makkah",
      timestamp: "2026-12-08T03:01:00.000Z",
    });

    // Cairo -> Cairo on emea -> alternate peer Makkah
    await harness.service.broadcastDuaArc({
      duaId: "emea_01JCHAL0000002",
      shard: "emea",
      category: "guidance",
      originCityLabel: "Cairo",
      targetShard: "emea",
      targetCityLabel: "Cairo",
      timestamp: "2026-12-08T03:02:00.000Z",
    });

    // Unknown city without coords falls back to shard anchor coords
    await harness.service.broadcastDuaArc({
      duaId: "apac_01JCHAL0000003",
      shard: "apac",
      category: "family",
      originCityLabel: "Quiet Village",
      targetShard: "apac",
      timestamp: "2026-12-08T03:03:00.000Z",
    });

    // Jakarta -> Jakarta Ameen arc on apac -> distinct peer Kuala Lumpur -> Jakarta
    await harness.service.broadcastAmeenArc({
      duaId: "apac_01JCHAL0000004",
      shard: "apac",
      fromCityLabel: "Jakarta",
      toCityLabel: "Jakarta",
      timestamp: "2026-12-08T03:04:00.000Z",
    });

    // New York -> New York Ameen arc on americas (from omitted -> defaults to NY anchor -> deduplicated to Detroit)
    await harness.service.broadcastAmeenArc({
      duaId: "amer_01JCHAL0000005",
      shard: "americas",
      toCityLabel: "New York",
      timestamp: "2026-12-08T03:05:00.000Z",
    });

    const globalSnap = await harness.service.getGlobePresenceSnapshot();
    const arcs = globalSnap.recentArcs ?? [];
    expect(arcs).toHaveLength(5);

    for (const arc of arcs) {
      const sameCoords =
        Math.abs(arc.fromLat - arc.toLat) < 0.001 && Math.abs(arc.fromLon - arc.toLon) < 0.001;
      expect(sameCoords).toBe(false);
    }

    const byTs = new Map(arcs.map((a) => [a.ts, a]));
    expect(byTs.get("2026-12-08T03:01:00.000Z")).toMatchObject({
      fromCity: "Makkah",
      toCity: "Cairo",
    });
    expect(byTs.get("2026-12-08T03:02:00.000Z")).toMatchObject({
      fromCity: "Cairo",
      toCity: "Makkah",
    });
    expect(byTs.get("2026-12-08T03:03:00.000Z")).toMatchObject({
      fromCity: "Quiet Village",
      fromLat: -6.2088,
      fromLon: 106.8456,
      toCity: "Kuala Lumpur",
    });
    expect(byTs.get("2026-12-08T03:04:00.000Z")).toMatchObject({
      type: "ameen",
      fromCity: "Kuala Lumpur",
      toCity: "Jakarta",
    });
    expect(byTs.get("2026-12-08T03:05:00.000Z")).toMatchObject({
      type: "ameen",
      fromCity: "Detroit",
      toCity: "New York",
    });
  });

  it("enforces <= 12 ring buffer under rapid concurrent overflow and deduplicates/sorts global snapshot", async () => {
    const writes: Promise<void>[] = [];
    // Push 16 concurrent arcs per shard (48 total)
    for (let i = 0; i < 16; i += 1) {
      const sec = String(i).padStart(2, "0");
      writes.push(
        harness.service.broadcastDuaArc({
          duaId: `emea_01JOVER${sec}000001`,
          shard: "emea",
          category: "healing",
          originCityLabel: "Makkah",
          targetShard: "emea",
          targetCityLabel: "London",
          timestamp: `2026-12-08T03:00:${sec}.000Z`,
        }),
        harness.service.broadcastDuaArc({
          duaId: `apac_01JOVER${sec}000002`,
          shard: "apac",
          category: "guidance",
          originCityLabel: "Jakarta",
          targetShard: "apac",
          targetCityLabel: "Tokyo",
          timestamp: `2026-12-08T03:01:${sec}.000Z`,
        }),
        harness.service.broadcastAmeenArc({
          duaId: `amer_01JOVER${sec}000003`,
          shard: "americas",
          fromCityLabel: "Toronto",
          toCityLabel: "New York",
          timestamp: `2026-12-08T03:02:${sec}.000Z`,
        }),
      );
    }
    await Promise.all(writes);

    expect(harness.countStoredArcs("emea")).toBe(12);
    expect(harness.countStoredArcs("apac")).toBe(12);
    expect(harness.countStoredArcs("americas")).toBe(12);

    // Push identical arc across two hubs directly to verify snapshot deduplication
    const dupArc: GlobeRecentArc = {
      type: "dua",
      fromCity: "London",
      fromLat: 51.5074,
      fromLon: -0.1278,
      toCity: "Cairo",
      toLat: 30.0444,
      toLon: 31.2357,
      ts: "2026-12-08T03:59:59.000Z",
    };
    await Promise.all([
      harness.getHub("emea").pushArc(dupArc),
      harness.getHub("apac").pushArc(dupArc),
    ]);

    for (const shard of ["emea", "apac", "americas"] as const) {
      const regional = await harness.service.getGlobePresenceSnapshot({ shard });
      expect(regional.recentArcs).toBeDefined();
      expect(regional.recentArcsCount).toBe(regional.recentArcs?.length);
      expect(regional.recentArcsCount).toBeLessThanOrEqual(12);
    }

    const globalSnap = await harness.service.getGlobePresenceSnapshot();
    const globalArcs = globalSnap.recentArcs ?? [];
    expect(globalSnap.recentArcsCount).toBe(globalArcs.length);
    expect(globalArcs.length).toBeLessThanOrEqual(12);
    expect(globalArcs).toHaveLength(12);

    // Deduplicated: dupArc appears exactly once at index 0
    const dupMatches = globalArcs.filter(
      (a) => a.ts === dupArc.ts && a.fromCity === "London" && a.toCity === "Cairo",
    );
    expect(dupMatches).toHaveLength(1);
    expect(globalArcs[0]?.ts).toBe("2026-12-08T03:59:59.000Z");

    // Strictly descending timestamp order
    for (let i = 1; i < globalArcs.length; i += 1) {
      const prev = globalArcs[i - 1]?.ts ?? "";
      const curr = globalArcs[i]?.ts ?? "";
      expect(prev >= curr).toBe(true);
    }
  });

  it("strips sensitive fields from RPC inputs, WS query params, and WS client frames before SQLite storage or broadcast", async () => {
    const sensitivePayload = {
      text: "PLAINTEXT_DUA_SECRET_MUST_NOT_LEAK",
      receiptToken: "thl_secret_receipt_token_999",
      ip: "203.0.113.42",
      email: "private@example.com",
    };

    const resEmea = (await harness.service.fetch(
      new Request(
        `https://internal/api/globe/ws?shard=emea&cityLabel=Makkah&text=${encodeURIComponent(sensitivePayload.text)}&receiptToken=${sensitivePayload.receiptToken}&ip=${sensitivePayload.ip}&email=${encodeURIComponent(sensitivePayload.email)}`,
        { headers: { Upgrade: "websocket" } },
      ),
    )) as Response & { webSocket: MockSocket };
    const resApac = (await harness.service.fetch(
      new Request("https://internal/api/globe/ws?shard=apac&cityLabel=Jakarta", {
        headers: { Upgrade: "websocket" },
      }),
    )) as Response & { webSocket: MockSocket };

    const serverWs = harness.getState("emea").getWebSockets()[0];
    expect(serverWs).toBeDefined();
    if (serverWs !== undefined) {
      await harness.getHub("emea").webSocketMessage(
        serverWs,
        JSON.stringify({
          kind: "presence",
          cityLabel: "Cairo",
          ...sensitivePayload,
        }),
      );
    }

    await harness.service.broadcastDuaArc({
      duaId: "emea_01JPRIV0000001",
      shard: "emea",
      category: "healing",
      originCityLabel: "Makkah",
      targetShard: "apac",
      targetCityLabel: "Jakarta",
      timestamp: "2026-12-08T03:10:00.000Z",
      ...sensitivePayload,
    } as Parameters<typeof harness.service.broadcastDuaArc>[0]);

    await harness.service.broadcastAmeenArc({
      duaId: "emea_01JPRIV0000001",
      shard: "emea",
      fromCityLabel: "Jakarta",
      toCityLabel: "Makkah",
      timestamp: "2026-12-08T03:11:00.000Z",
      ...sensitivePayload,
    } as Parameters<typeof harness.service.broadcastAmeenArc>[0]);

    const sqlRows = harness
      .getState("emea")
      .sqlStorage.db.prepare("SELECT * FROM recent_arcs")
      .all();
    const attachments = harness
      .getState("emea")
      .getWebSockets()
      .map((ws) => ws.deserializeAttachment());
    const globalSnap = await harness.service.getGlobePresenceSnapshot();

    const serializedAudit = JSON.stringify({
      sqlRows,
      attachments,
      globalSnap,
      emeaMessages: resEmea.webSocket.receivedMessages,
      apacMessages: resApac.webSocket.receivedMessages,
    });

    for (const secret of Object.values(sensitivePayload)) {
      expect(serializedAudit).not.toContain(secret);
    }
    for (const forbiddenKey of ["receiptToken", "email", '"ip"']) {
      expect(serializedAudit).not.toContain(forbiddenKey);
    }
  });

  it("returns structured 400 JSON responses instead of throwing on invalid NightHubService.fetch() or NightBandHub.fetch() requests", async () => {
    const cases = [
      {
        req: new Request("https://internal/api/globe/ws?shard=emea"),
        expectedCode: "VALIDATION_ERROR",
      },
      {
        req: new Request("https://internal/api/globe/ws?shard=emea", {
          headers: { Upgrade: "h2c" },
        }),
        expectedCode: "VALIDATION_ERROR",
      },
      {
        req: new Request("https://internal/api/globe/ws", {
          headers: { Upgrade: "websocket" },
        }),
        expectedCode: "SHARD_ROUTING_ERROR",
      },
      {
        req: new Request("https://internal/api/globe/ws?shard=invalid&region=emea", {
          headers: { Upgrade: "websocket" },
        }),
        expectedCode: "SHARD_ROUTING_ERROR",
      },
      {
        req: new Request("https://internal/api/globe/ws?shard=", {
          headers: { Upgrade: "websocket" },
        }),
        expectedCode: "SHARD_ROUTING_ERROR",
      },
      {
        req: new Request("https://internal/api/globe/ws?region=unknown", {
          headers: { Upgrade: "websocket" },
        }),
        expectedCode: "SHARD_ROUTING_ERROR",
      },
    ];

    for (const testCase of cases) {
      const svcRes = await harness.service.fetch(testCase.req);
      expect(svcRes.status).toBe(400);
      expect(svcRes.headers.get("content-type")).toContain("application/json");
      const svcBody = (await svcRes.json()) as { code: string; error: string };
      expect(svcBody.code).toBe(testCase.expectedCode);
      expect(svcBody.error.length).toBeGreaterThan(0);

      const hubRes = await harness.getHub("emea").fetch(testCase.req);
      expect(hubRes.status).toBe(400);
      const hubBody = (await hubRes.json()) as { code: string };
      expect(hubBody.code).toBe(testCase.expectedCode);
    }

    // Case-insensitive Upgrade header succeeds
    const mixedCaseUpgrade = await harness.service.fetch(
      new Request("https://internal/api/globe/ws?shard=americas", {
        headers: { Upgrade: "WeBsOcKeT" },
      }),
    );
    expect(mixedCaseUpgrade.status).toBe(101);
  });
});
