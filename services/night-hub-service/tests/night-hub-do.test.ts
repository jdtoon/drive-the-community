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

describe("NightBandHub Durable Object SQLite & WebSocket Hibernation", () => {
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

  it("connects two clients, broadcasts live dua/ameen arcs across shards, and decrements counts on close", async () => {
    const resA = (await harness.service.fetch(
      new Request(
        "https://internal/api/globe/ws?shard=emea&cityLabel=Makkah&lat=21.4225&lon=39.8262",
        { headers: { Upgrade: "websocket" } },
      ),
    )) as Response & { webSocket: MockSocket };
    expect(resA.status).toBe(101);
    const clientA = resA.webSocket;

    const initialFramesA = clientA.parsedReceived<WsFrame>();
    expect(initialFramesA).toHaveLength(1);
    expect(initialFramesA[0]?.kind).toBe("snapshot");
    expect(initialFramesA[0]?.snapshot?.totalLightsAwake).toBe(1);
    expect(initialFramesA[0]?.snapshot?.activeCitiesCount).toBe(1);

    const resB = (await harness.service.fetch(
      new Request(
        "https://internal/api/globe/ws?shard=emea&cityLabel=Cairo&lat=30.0444&lon=31.2357",
        { headers: { Upgrade: "websocket" } },
      ),
    )) as Response & { webSocket: MockSocket };
    expect(resB.status).toBe(101);
    const clientB = resB.webSocket;

    const resApac = (await harness.service.fetch(
      new Request(
        "https://internal/api/globe/ws?shard=apac&cityLabel=Jakarta&lat=-6.2088&lon=106.8456",
        { headers: { Upgrade: "websocket" } },
      ),
    )) as Response & { webSocket: MockSocket };
    expect(resApac.status).toBe(101);
    const clientApac = resApac.webSocket;

    // Client A received presence update when Client B joined
    const aPresence = clientA.parsedReceived<WsFrame>().at(-1);
    expect(aPresence?.kind).toBe("presence");
    expect(aPresence?.snapshot?.totalLightsAwake).toBe(2);
    expect(aPresence?.snapshot?.activeCitiesCount).toBe(2);

    // Broadcast dua & ameen arcs
    const startMs = performance.now();
    await harness.service.broadcastDuaArc({
      duaId: "emea_01JARC00000001",
      shard: "emea",
      category: "healing",
      originCityLabel: "Makkah",
      originLat: 21.4225,
      originLon: 39.8262,
      targetShard: "emea",
      targetCityLabel: "Cairo",
      targetLat: 30.0444,
      targetLon: 31.2357,
      timestamp: "2026-12-08T03:01:00.000Z",
    });

    await harness.service.broadcastAmeenArc({
      duaId: "emea_01JARC00000001",
      shard: "emea",
      fromCityLabel: "Jakarta",
      fromLat: -6.2088,
      fromLon: 106.8456,
      toCityLabel: "Makkah",
      toLat: 21.4225,
      toLon: 39.8262,
      timestamp: "2026-12-08T03:02:00.000Z",
    });
    const elapsedMs = performance.now() - startMs;
    expect(elapsedMs).toBeLessThan(200);

    const aArcs = clientA.parsedReceived<WsFrame>().filter((f) => f.kind === "arc");
    const bArcs = clientB.parsedReceived<WsFrame>().filter((f) => f.kind === "arc");
    const apacArcs = clientApac.parsedReceived<WsFrame>().filter((f) => f.kind === "arc");
    expect(aArcs).toHaveLength(2);
    expect(bArcs).toHaveLength(2);
    expect(apacArcs).toHaveLength(2);
    expect(aArcs[0]?.arc?.type).toBe("dua");
    expect(aArcs[1]?.arc?.type).toBe("ameen");

    // Originating shard stores recent_arcs; peer shards only fan out live frames without duplicating SQLite rows
    expect(harness.countStoredArcs("emea")).toBe(2);
    expect(harness.countStoredArcs("apac")).toBe(0);
    expect(harness.countStoredArcs("americas")).toBe(0);

    // Disconnect Client B and verify count decrements accurately
    const serverSocketB = harness.getState("emea").getWebSockets()[1];
    expect(serverSocketB).toBeDefined();
    if (serverSocketB !== undefined) {
      await harness.getHub("emea").webSocketClose(serverSocketB, 1000, "client left", true);
    }

    const aAfterClose = clientA.parsedReceived<WsFrame>().at(-1);
    expect(aAfterClose?.kind).toBe("presence");
    expect(aAfterClose?.snapshot?.totalLightsAwake).toBe(1);
    expect(aAfterClose?.snapshot?.activeCitiesCount).toBe(1);
    expect(aAfterClose?.snapshot?.beacons[0]?.cityLabel).toBe("Makkah");
  });

  it("reconstructs city beacon counts after DO hibernation eviction via deserializeAttachment()", async () => {
    await harness.service.fetch(
      new Request("https://internal/api/globe/ws?shard=emea&cityLabel=London", {
        headers: { Upgrade: "websocket" },
      }),
    );
    await harness.service.fetch(
      new Request("https://internal/api/globe/ws?shard=emea&cityLabel=London", {
        headers: { Upgrade: "websocket" },
      }),
    );
    await harness.service.fetch(
      new Request("https://internal/api/globe/ws?shard=emea&cityLabel=Cairo", {
        headers: { Upgrade: "websocket" },
      }),
    );

    // Simulate DO memory eviction and cold wake-up from persisted storage + hibernated WebSockets
    const wokenHub = harness.evictHub("emea");
    const snapshot = await wokenHub.getRegionSnapshot();
    expect(snapshot.totalLightsAwake).toBe(3);
    expect(snapshot.activeCitiesCount).toBe(2);
    expect(snapshot.beacons).toEqual([
      {
        cityLabel: "London",
        shard: "emea",
        lat: 51.5074,
        lon: -0.1278,
        activeCount: 2,
      },
      {
        cityLabel: "Cairo",
        shard: "emea",
        lat: 30.0444,
        lon: 31.2357,
        activeCount: 1,
      },
    ]);
  });

  it("handles ping, presence updates, and safely ignores malformed or oversized frames", async () => {
    const res = (await harness.service.fetch(
      new Request("https://internal/api/globe/ws?shard=americas&cityLabel=Detroit", {
        headers: { Upgrade: "websocket" },
      }),
    )) as Response & { webSocket: MockSocket };
    const client = res.webSocket;
    const serverWs = harness.getState("americas").getWebSockets()[0];
    expect(serverWs).toBeDefined();
    if (serverWs === undefined) return;

    const hub = harness.getHub("americas");
    await hub.webSocketMessage(serverWs, JSON.stringify({ kind: "ping" }));
    expect(client.parsedReceived<WsFrame>().at(-1)).toEqual({
      kind: "pong",
      ts: FIXED_NOW.toISOString(),
    });

    await hub.webSocketMessage(
      serverWs,
      JSON.stringify({ kind: "presence", cityLabel: "Toronto" }),
    );
    const updatedPresence = client.parsedReceived<WsFrame>().at(-1);
    expect(updatedPresence?.kind).toBe("presence");
    expect(updatedPresence?.snapshot?.beacons[0]?.cityLabel).toBe("Toronto");
    expect(updatedPresence?.snapshot?.beacons[0]?.lat).toBe(43.6532);

    // Malformed JSON and >2048 byte payload must be ignored without throwing
    const countBefore = client.receivedMessages.length;
    await hub.webSocketMessage(serverWs, "{not-valid-json");
    await hub.webSocketMessage(serverWs, "x".repeat(2050));
    expect(client.receivedMessages.length).toBe(countBefore);
  });

  it("caps recent_arcs SQLite ring buffer at 12 and strips extraneous fields", async () => {
    const hub = harness.getHub("emea");
    for (let i = 0; i < 20; i += 1) {
      const minute = String(i).padStart(2, "0");
      await hub.pushArc({
        type: i % 2 === 0 ? "dua" : "ameen",
        fromCity: "Makkah",
        fromLat: 21.4225,
        fromLon: 39.8262,
        toCity: "Cairo",
        toLat: 30.0444,
        toLon: 31.2357,
        ts: `2026-12-08T03:${minute}:00.000Z`,
        // @ts-expect-error verifying runtime strip of extraneous plaintext fields
        text: "secret-dua-text-must-never-persist",
        receiptToken: "tok_secret_never_persist",
      });
    }

    expect(harness.countStoredArcs("emea")).toBe(12);
    const snapshot = await hub.getRegionSnapshot();
    expect(snapshot.recentArcsCount).toBe(12);
    expect(snapshot.recentArcs).toHaveLength(12);
    expect(snapshot.recentArcs?.[0]?.ts).toBe("2026-12-08T03:19:00.000Z");
    expect(snapshot.recentArcs?.[11]?.ts).toBe("2026-12-08T03:08:00.000Z");

    const serialized = JSON.stringify(snapshot);
    expect(serialized).not.toContain("secret-dua-text-must-never-persist");
    expect(serialized).not.toContain("tok_secret_never_persist");
  });
});
