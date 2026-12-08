import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { GlobePresenceSnapshot } from "@final-third/rpc-types";
import {
  CURATED_WORLD_CITIES,
  type CuratedCity,
  computeNightWindow,
} from "@final-third/solar-math";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildCityIcsPayload,
  deriveHorizonMode,
  detectInitialCity,
  formatCountdownMinutes,
  formatLocalNightWindow,
  getActiveCitiesInFinalThird,
  groupCitiesByRegion,
  mergeBeaconsWithCities,
  mergeRecentArcs,
  mergeRegionalSnapshot,
} from "../src/lib/state/horizon.js";
import {
  buildGlobeWsUrl,
  computeReconnectDelayMs,
  createNightStreamClient,
  type NightStreamConnectionState,
  parseNightStreamFrame,
  type WebSocketLike,
} from "../src/lib/ws/night-stream.js";

function collectFiles(dir: string, exts: ReadonlySet<string>): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".svelte-kit" || entry.name === "build") {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectFiles(full, exts));
    } else if (exts.has(path.extname(entry.name).toLowerCase())) {
      out.push(full);
    }
  }
  return out;
}

class MockWebSocket implements WebSocketLike {
  readonly url: string;
  readonly sent: string[] = [];
  readyState = 0; // CONNECTING
  onopen: ((event: unknown) => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  onclose: ((event: unknown) => void) | null = null;
  closedWith: { code?: number; reason?: string } | null = null;

  constructor(url: string) {
    this.url = url;
  }

  send(data: string): void {
    this.sent.push(data);
  }

  close(code?: number, reason?: string): void {
    this.readyState = 3; // CLOSED
    this.closedWith = { code, reason };
    this.onclose?.({ code, reason });
  }

  triggerOpen(): void {
    this.readyState = 1; // OPEN
    this.onopen?.({});
  }

  triggerMessage(payload: unknown): void {
    this.onmessage?.({
      data: typeof payload === "string" ? payload : JSON.stringify(payload),
    });
  }

  triggerDrop(): void {
    this.readyState = 3;
    this.onerror?.({});
    this.onclose?.({ code: 1006, reason: "network-drop" });
  }
}

function mustCity(id: string): CuratedCity {
  const match = CURATED_WORLD_CITIES.find((c) => c.id === id);
  if (match === undefined) {
    throw new Error(`Missing curated city: ${id}`);
  }
  return match;
}

describe("horizon pure domain helpers", () => {
  it("detects initial coarse city from IANA timezone", () => {
    expect(detectInitialCity("Africa/Johannesburg").id).toBe("johannesburg");
    expect(detectInitialCity("America/New_York").id).toBe("new-york");
    expect(detectInitialCity("Asia/Jakarta").id).toBe("jakarta");
    expect(detectInitialCity("").id).toBe("makkah");
    expect(detectInitialCity("Mars/Olympus").id).toBe("makkah");
  });

  it("formats local night window and countdown cleanly", () => {
    const makkah = mustCity("makkah");
    const now = new Date("2026-12-08T12:00:00Z");
    const window = computeNightWindow(makkah.lat, makkah.lon, now);
    const formatted = formatLocalNightWindow(window, makkah.timezone);

    expect(formatted).toMatch(/^\d{2}:\d{2} – \d{2}:\d{2}$/);
    expect(formatCountdownMinutes(98)).toBe("01:38");
    expect(formatCountdownMinutes(0)).toBe("00:00");
    expect(formatCountdownMinutes(-5)).toBe("00:00");
  });

  it("transitions cleanly between Daytime, Preview 3 AM, Local 3 AM, and Fajr Dawn", () => {
    const makkah = mustCity("makkah");
    const daytimeNow = new Date("2026-12-08T12:00:00Z");
    const dayWindow = computeNightWindow(makkah.lat, makkah.lon, daytimeNow);
    expect(dayWindow.isInsideFinalThird).toBe(false);

    expect(
      deriveHorizonMode({ window: dayWindow, preview3am: false, wasInsideFinalThird: false }),
    ).toEqual({
      mode: "daytime",
      isNightOrPreview: false,
      hasDawnArrived: false,
    });

    expect(
      deriveHorizonMode({ window: dayWindow, preview3am: true, wasInsideFinalThird: false }),
    ).toEqual({
      mode: "preview",
      isNightOrPreview: true,
      hasDawnArrived: false,
    });

    // At 01:30 UTC it is 04:30 AM in Makkah (UTC+3), inside the Final Third
    const nightNow = new Date("2026-12-08T01:30:00Z");
    const nightWindow = computeNightWindow(makkah.lat, makkah.lon, nightNow);
    expect(nightWindow.isInsideFinalThird).toBe(true);

    expect(
      deriveHorizonMode({ window: nightWindow, preview3am: false, wasInsideFinalThird: true }),
    ).toEqual({
      mode: "night",
      isNightOrPreview: true,
      hasDawnArrived: false,
    });

    // Fajr arrival when transitioning out of Final Third
    expect(
      deriveHorizonMode({ window: dayWindow, preview3am: false, wasInsideFinalThird: true }),
    ).toEqual({
      mode: "daytime",
      isNightOrPreview: false,
      hasDawnArrived: true,
    });

    // Fajr boundary minute === 0
    expect(
      deriveHorizonMode({
        window: { ...nightWindow, minutesUntilFajr: 0 },
        preview3am: false,
        wasInsideFinalThird: true,
      }),
    ).toEqual({
      mode: "daytime",
      isNightOrPreview: false,
      hasDawnArrived: true,
    });
  });

  it("builds valid RFC 5545 .ics calendar payload with UTC DTSTART/DTEND and VALARM", () => {
    const london = mustCity("london");
    const now = new Date("2026-12-08T12:00:00Z");
    const window = computeNightWindow(london.lat, london.lon, now);
    const payload = buildCityIcsPayload(london, window, now);

    expect(payload.filename).toBe("final-third-london.ics");
    expect(payload.mimeType).toBe("text/calendar;charset=utf-8");
    expect(payload.content).toContain("BEGIN:VCALENDAR\r\n");
    expect(payload.content).toContain("UID:thuluth-london-20261208@finalthird\r\n");
    expect(payload.content).toMatch(/DTSTART:\d{8}T\d{6}Z\r\n/);
    expect(payload.content).toMatch(/DTEND:\d{8}T\d{6}Z\r\n/);
    expect(payload.content).toContain("BEGIN:VALARM\r\n");
    expect(payload.content).toContain("TRIGGER:-PT15M\r\n");
    expect(payload.content).toContain("END:VALARM\r\n");
    expect(payload.content).toContain("END:VCALENDAR\r\n");
  });

  it("computes active cities in Final Third and merges live snapshot beacons", () => {
    const nightUtc = new Date("2026-12-08T01:30:00Z");
    const active = getActiveCitiesInFinalThird(nightUtc);
    expect(active.some((c) => c.id === "makkah")).toBe(true);
    expect(active.some((c) => c.id === "cairo")).toBe(true);

    const makkah = mustCity("makkah");
    const snapshot: GlobePresenceSnapshot = {
      totalLightsAwake: 14,
      activeCitiesCount: 2,
      beacons: [
        { cityLabel: "Cairo", shard: "emea", lat: 30.0444, lon: 31.2357, activeCount: 11 },
        { cityLabel: "Custom Oasis", shard: "emea", lat: 24.0, lon: 42.0, activeCount: 3 },
      ],
      recentArcsCount: 0,
      updatedAt: "2026-12-08T01:30:00.000Z",
    };

    const merged = mergeBeaconsWithCities(snapshot, makkah);
    const makkahBeacon = merged.find((b) => b.id === "makkah");
    const cairoBeacon = merged.find((b) => b.id === "cairo");
    const customBeacon = merged.find((b) => b.label === "Custom Oasis");

    expect(makkahBeacon?.isUserCity).toBe(true);
    expect(cairoBeacon?.activeCount).toBe(11);
    expect(customBeacon?.activeCount).toBe(3);

    const grouped = groupCitiesByRegion(CURATED_WORLD_CITIES, "cairo");
    expect(grouped.emea.map((c) => c.id)).toEqual(["cairo"]);
    expect(grouped.apac).toEqual([]);
    expect(grouped.americas).toEqual([]);
  });

  it("merges single-shard WS snapshot & presence without erasing other shards or recentArcs", () => {
    const globalSnapshot: GlobePresenceSnapshot = {
      totalLightsAwake: 15,
      activeCitiesCount: 3,
      beacons: [
        { cityLabel: "Cairo", shard: "emea", lat: 30.0444, lon: 31.2357, activeCount: 4 },
        { cityLabel: "Jakarta", shard: "apac", lat: -6.2088, lon: 106.8456, activeCount: 6 },
        { cityLabel: "New York", shard: "americas", lat: 40.7128, lon: -74.006, activeCount: 5 },
      ],
      recentArcsCount: 2,
      recentArcs: [
        {
          type: "dua",
          fromCity: "Jakarta",
          fromLat: -6.2088,
          fromLon: 106.8456,
          toCity: "Makkah",
          toLat: 21.4225,
          toLon: 39.8262,
          ts: "2026-12-08T01:29:00.000Z",
        },
        {
          type: "ameen",
          fromCity: "New York",
          fromLat: 40.7128,
          fromLon: -74.006,
          toCity: "Cairo",
          toLat: 30.0444,
          toLon: 31.2357,
          ts: "2026-12-08T01:28:00.000Z",
        },
      ],
      updatedAt: "2026-12-08T01:29:30.000Z",
    };

    const emeaWsSnapshot: GlobePresenceSnapshot = {
      totalLightsAwake: 7,
      activeCitiesCount: 2,
      beacons: [
        { cityLabel: "Makkah", shard: "emea", lat: 21.4225, lon: 39.8262, activeCount: 5 },
        { cityLabel: "Cairo", shard: "emea", lat: 30.0444, lon: 31.2357, activeCount: 2 },
      ],
      recentArcsCount: 1,
      recentArcs: [
        {
          type: "dua",
          fromCity: "Makkah",
          fromLat: 21.4225,
          fromLon: 39.8262,
          toCity: "Cairo",
          toLat: 30.0444,
          toLon: 31.2357,
          ts: "2026-12-08T01:30:00.000Z",
        },
      ],
      updatedAt: "2026-12-08T01:30:00.000Z",
    };

    const afterWsSnapshot = mergeRegionalSnapshot(globalSnapshot, emeaWsSnapshot, "emea");
    expect(afterWsSnapshot.totalLightsAwake).toBe(5 + 2 + 6 + 5);
    expect(afterWsSnapshot.activeCitiesCount).toBe(4);
    expect(
      afterWsSnapshot.beacons.map((b) => `${b.shard}:${b.cityLabel}:${b.activeCount}`),
    ).toEqual(["apac:Jakarta:6", "emea:Makkah:5", "americas:New York:5", "emea:Cairo:2"]);
    expect(afterWsSnapshot.recentArcsCount).toBe(3);
    expect(afterWsSnapshot.recentArcs?.[0]?.ts).toBe("2026-12-08T01:30:00.000Z");

    // When EMEA presence drops to zero beacons, APAC and AMERICAS beacons + recentArcs stay intact
    const emeaEmptyPresence: GlobePresenceSnapshot = {
      totalLightsAwake: 0,
      activeCitiesCount: 0,
      beacons: [],
      recentArcsCount: 0,
      recentArcs: [],
      updatedAt: "2026-12-08T01:31:00.000Z",
    };
    const afterEmptyEmea = mergeRegionalSnapshot(afterWsSnapshot, emeaEmptyPresence, "emea");
    expect(afterEmptyEmea.totalLightsAwake).toBe(11);
    expect(afterEmptyEmea.activeCitiesCount).toBe(2);
    expect(afterEmptyEmea.beacons.map((b) => b.cityLabel)).toEqual(["Jakarta", "New York"]);
    expect(afterEmptyEmea.recentArcsCount).toBe(3);

    // mergeRecentArcs deduplicates and caps to maxItems
    const mergedArcs = mergeRecentArcs(
      afterWsSnapshot.recentArcs ?? [],
      [
        {
          type: "dua",
          fromCity: "Makkah",
          fromLat: 21.4225,
          fromLon: 39.8262,
          toCity: "Cairo",
          toLat: 30.0444,
          toLon: 31.2357,
          ts: "2026-12-08T01:30:00.000Z",
        },
      ],
      2,
    );
    expect(mergedArcs).toHaveLength(2);
    expect(mergedArcs[0]?.ts).toBe("2026-12-08T01:30:00.000Z");
    expect(mergedArcs[1]?.ts).toBe("2026-12-08T01:29:00.000Z");
  });

  it("contains zero navigator.geolocation calls across apps/public-pwa/src and pure horizon.ts", () => {
    const appRoot = path.resolve(import.meta.dirname, "..");
    const files = collectFiles(
      path.join(appRoot, "src"),
      new Set([".ts", ".svelte", ".js", ".mjs"]),
    );
    for (const file of files) {
      const content = readFileSync(file, "utf8");
      expect(content.includes("navigator.geolocation"), `${file} uses geolocation`).toBe(false);
    }

    const horizonSrc = readFileSync(
      path.join(appRoot, "src", "lib", "state", "horizon.ts"),
      "utf8",
    );
    expect(/\bDate\.now\b/.test(horizonSrc)).toBe(false);
    expect(/\bMath\.random\b/.test(horizonSrc)).toBe(false);
  });
});

describe("night-stream WebSocket client & parser", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("builds ws: and wss: URLs with shard and coarse city parameters", () => {
    const wssUrl = buildGlobeWsUrl("https://final-third.drivethecommunity.workers.dev", {
      shard: "emea",
      cityLabel: "Makkah",
      lat: 21.4225,
      lon: 39.8262,
    });
    expect(wssUrl).toBe(
      "wss://final-third.drivethecommunity.workers.dev/api/globe/ws?shard=emea&cityLabel=Makkah&lat=21.4225&lon=39.8262",
    );

    const wsUrl = buildGlobeWsUrl("http://127.0.0.1:5173", {
      shard: "apac",
      cityLabel: "Jakarta",
      lat: -6.2088,
      lon: 106.8456,
    });
    expect(wsUrl).toBe(
      "ws://127.0.0.1:5173/api/globe/ws?shard=apac&cityLabel=Jakarta&lat=-6.2088&lon=106.8456",
    );
  });

  it("parses snapshot, presence, arc, and pong frames and rejects invalid payloads", () => {
    const snapshot = {
      totalLightsAwake: 3,
      activeCitiesCount: 1,
      beacons: [{ cityLabel: "Makkah", shard: "emea", lat: 21.4225, lon: 39.8262, activeCount: 3 }],
      recentArcsCount: 1,
      updatedAt: "2026-12-08T01:30:00.000Z",
    };
    const arc = {
      type: "dua" as const,
      fromCity: "Makkah",
      fromLat: 21.4225,
      fromLon: 39.8262,
      toCity: "Cairo",
      toLat: 30.0444,
      toLon: 31.2357,
      ts: "2026-12-08T01:30:00.000Z",
    };

    expect(
      parseNightStreamFrame(JSON.stringify({ kind: "snapshot", snapshot, recentArcs: [arc] })),
    ).toEqual({
      kind: "snapshot",
      snapshot,
      recentArcs: [arc],
    });
    expect(parseNightStreamFrame(JSON.stringify({ kind: "presence", snapshot }))).toEqual({
      kind: "presence",
      snapshot,
    });
    expect(parseNightStreamFrame(JSON.stringify({ kind: "arc", arc }))).toEqual({
      kind: "arc",
      arc,
    });
    expect(
      parseNightStreamFrame(JSON.stringify({ kind: "pong", ts: "2026-12-08T01:30:00.000Z" })),
    ).toEqual({
      kind: "pong",
      ts: "2026-12-08T01:30:00.000Z",
    });

    expect(parseNightStreamFrame("not json")).toBeNull();
    expect(parseNightStreamFrame(JSON.stringify({ kind: "unknown" }))).toBeNull();
    expect(
      parseNightStreamFrame(JSON.stringify({ kind: "arc", arc: { type: "invalid" } })),
    ).toBeNull();
  });

  it("computes exponential backoff reconnect delays capped at 30s", () => {
    expect(computeReconnectDelayMs(0)).toBe(1000);
    expect(computeReconnectDelayMs(1)).toBe(2000);
    expect(computeReconnectDelayMs(2)).toBe(4000);
    expect(computeReconnectDelayMs(3)).toBe(8000);
    expect(computeReconnectDelayMs(4)).toBe(16000);
    expect(computeReconnectDelayMs(5)).toBe(30000);
    expect(computeReconnectDelayMs(10)).toBe(30000);
  });

  it("handles snapshots, live arcs, heartbeats, backoff reconnects, city switch, and offline close", () => {
    const sockets: MockWebSocket[] = [];
    const states: NightStreamConnectionState[] = [];
    const snapshots: GlobePresenceSnapshot[] = [];
    const receivedArcs: string[] = [];
    let online = true;

    const client = createNightStreamClient({
      origin: "https://finalthird.example",
      initialCity: { shard: "emea", cityLabel: "Makkah", lat: 21.4225, lon: 39.8262 },
      createWebSocket: (url) => {
        const ws = new MockWebSocket(url);
        sockets.push(ws);
        return ws;
      },
      isOnline: () => online,
      heartbeatIntervalMs: 10_000,
      baseReconnectMs: 1000,
      maxReconnectMs: 30_000,
      maxRetriesBeforeDegraded: 2,
      onSnapshot: (snap) => snapshots.push(snap),
      onPresence: (snap) => snapshots.push(snap),
      onArc: (arc) => receivedArcs.push(`${arc.type}:${arc.fromCity}->${arc.toCity}`),
      onConnectionState: (s) => states.push(s),
    });

    client.connect();
    expect(sockets).toHaveLength(1);
    expect(states.at(-1)).toBe("connecting");

    const sock0 = sockets[0];
    if (sock0 === undefined) throw new Error("Expected socket 0");
    sock0.triggerOpen();
    expect(states.at(-1)).toBe("connected");

    // Heartbeat ping
    vi.advanceTimersByTime(10_000);
    expect(sock0.sent).toContain(JSON.stringify({ kind: "ping" }));

    // Snapshot & arc delivery
    sock0.triggerMessage({
      kind: "snapshot",
      snapshot: {
        totalLightsAwake: 5,
        activeCitiesCount: 1,
        beacons: [
          { cityLabel: "Makkah", shard: "emea", lat: 21.4225, lon: 39.8262, activeCount: 5 },
        ],
        recentArcsCount: 0,
        updatedAt: "2026-12-08T01:30:00.000Z",
      },
      recentArcs: [],
    });
    expect(snapshots).toHaveLength(1);

    sock0.triggerMessage({
      kind: "arc",
      arc: {
        type: "ameen",
        fromCity: "Cairo",
        fromLat: 30.0444,
        fromLon: 31.2357,
        toCity: "Makkah",
        toLat: 21.4225,
        toLon: 39.8262,
        ts: "2026-12-08T01:31:00.000Z",
      },
    });
    expect(receivedArcs).toEqual(["ameen:Cairo->Makkah"]);

    // Same-shard city switch sends presence frame without opening a new socket
    client.switchCity({ shard: "emea", cityLabel: "Cairo", lat: 30.0444, lon: 31.2357 });
    expect(sockets).toHaveLength(1);
    expect(sock0.sent.at(-1)).toBe(
      JSON.stringify({ kind: "presence", cityLabel: "Cairo", lat: 30.0444, lon: 31.2357 }),
    );

    // Cross-shard city switch opens a new socket on the new shard
    client.switchCity({ shard: "apac", cityLabel: "Jakarta", lat: -6.2088, lon: 106.8456 });
    expect(sockets).toHaveLength(2);
    const sock1 = sockets[1];
    if (sock1 === undefined) throw new Error("Expected socket 1");
    expect(sock1.url).toContain("shard=apac");
    sock1.triggerOpen();

    // Network drop triggers exponential backoff: 1s then 2s -> degraded
    sock1.triggerDrop();
    expect(states.at(-1)).toBe("reconnecting");
    vi.advanceTimersByTime(999);
    expect(sockets).toHaveLength(2);
    vi.advanceTimersByTime(1);
    expect(sockets).toHaveLength(3);

    const sock2 = sockets[2];
    if (sock2 === undefined) throw new Error("Expected socket 2");
    sock2.triggerDrop();
    expect(states.at(-1)).toBe("degraded");
    vi.advanceTimersByTime(1999);
    expect(sockets).toHaveLength(3);
    vi.advanceTimersByTime(1);
    expect(sockets).toHaveLength(4);

    // Offline gracefully closes without reconnect loop
    online = false;
    client.setOnline(false);
    expect(client.getState()).toBe("offline");
    vi.advanceTimersByTime(60_000);
    expect(sockets).toHaveLength(4);

    // Back online reconnects cleanly
    online = true;
    client.setOnline(true);
    expect(sockets).toHaveLength(5);

    client.dispose();
    expect(client.getState()).toBe("closed");
  });
});
