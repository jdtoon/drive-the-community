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
  formatLocalNightWindow,
  formatTimeInTimezone,
  mergeBeaconsWithCities,
} from "../src/lib/state/horizon.js";
import {
  computeReconnectDelayMs,
  createNightStreamClient,
  type NightStreamConnectionState,
  parseNightStreamFrame,
  type WebSocketLike,
} from "../src/lib/ws/night-stream.js";

function collectSourceFiles(dir: string, exts: ReadonlySet<string>): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".svelte-kit" || entry.name === "build") {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectSourceFiles(full, exts));
    } else if (exts.has(path.extname(entry.name).toLowerCase())) {
      out.push(full);
    }
  }
  return out;
}

class ProbeWebSocket implements WebSocketLike {
  readonly url: string;
  readonly sent: string[] = [];
  readyState = 0;
  throwOnSend = false;
  onopen: ((event: unknown) => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  onclose: ((event: unknown) => void) | null = null;
  closeCalls = 0;

  constructor(url: string) {
    this.url = url;
  }

  send(data: string): void {
    if (this.throwOnSend) {
      throw new Error("Simulated send failure");
    }
    this.sent.push(data);
  }

  close(code?: number, reason?: string): void {
    this.closeCalls += 1;
    this.readyState = 3;
    this.onclose?.({ code, reason });
  }

  triggerOpen(): void {
    this.readyState = 1;
    this.onopen?.({});
  }

  triggerMessageRaw(data: unknown): void {
    this.onmessage?.({ data });
  }

  triggerDrop(): void {
    this.readyState = 3;
    this.onerror?.({});
    this.onclose?.({ code: 1006, reason: "drop" });
  }
}

function mustCity(id: string): CuratedCity {
  const match = CURATED_WORLD_CITIES.find((c) => c.id === id);
  if (match === undefined) {
    throw new Error(`Missing curated city: ${id}`);
  }
  return match;
}

describe("P2 challenger probes: horizon.ts", () => {
  it("resolves unknown and varied IANA timezones safely without throwing", () => {
    const cases: readonly { readonly tz: string | undefined; readonly expectedId?: string }[] = [
      { tz: "Invalid/Zone", expectedId: "makkah" },
      { tz: "", expectedId: "makkah" },
      { tz: "   ", expectedId: "makkah" },
      { tz: undefined, expectedId: "makkah" },
      { tz: "Pacific/Honolulu", expectedId: "sydney" },
      { tz: "Asia/Tokyo", expectedId: "tokyo" },
      { tz: "America/New_York", expectedId: "new-york" },
      { tz: "Africa/Johannesburg", expectedId: "johannesburg" },
      { tz: "Asia/Kathmandu" },
      { tz: "Etc/GMT+12" },
    ];

    const sampleDate = new Date("2026-12-08T18:45:00Z");
    for (const item of cases) {
      const city = detectInitialCity(item.tz);
      expect(CURATED_WORLD_CITIES.some((c) => c.id === city.id)).toBe(true);
      if (item.expectedId !== undefined) {
        expect(city.id).toBe(item.expectedId);
      }

      const formatted = formatTimeInTimezone(sampleDate, item.tz ?? "UTC");
      expect(formatted).toMatch(/^\d{2}:\d{2}$/);
    }
  });

  it("handles exact Final Third, Fajr arrival, and polar/high-latitude boundaries", () => {
    const makkah = mustCity("makkah");
    const baseWindow = computeNightWindow(makkah.lat, makkah.lon, new Date("2026-12-08T12:00:00Z"));

    const justBeforeStart = new Date(baseWindow.finalThirdStartUtc.getTime() - 1);
    const beforeWin = computeNightWindow(makkah.lat, makkah.lon, justBeforeStart);
    expect(beforeWin.isInsideFinalThird).toBe(false);
    expect(
      deriveHorizonMode({ window: beforeWin, preview3am: false, wasInsideFinalThird: false }),
    ).toEqual({
      mode: "daytime",
      isNightOrPreview: false,
      hasDawnArrived: false,
    });

    const atExactStart = new Date(baseWindow.finalThirdStartUtc.getTime());
    const startWin = computeNightWindow(makkah.lat, makkah.lon, atExactStart);
    expect(startWin.isInsideFinalThird).toBe(true);
    expect(startWin.minutesUntilStart).toBe(0);
    expect(
      deriveHorizonMode({ window: startWin, preview3am: false, wasInsideFinalThird: false }),
    ).toEqual({
      mode: "night",
      isNightOrPreview: true,
      hasDawnArrived: false,
    });

    const tenSecBeforeFajr = new Date(baseWindow.fajrUtc.getTime() - 10_000);
    const almostFajrWin = computeNightWindow(makkah.lat, makkah.lon, tenSecBeforeFajr);
    expect(almostFajrWin.isInsideFinalThird).toBe(true);
    expect(almostFajrWin.minutesUntilFajr).toBe(0);
    expect(
      deriveHorizonMode({ window: almostFajrWin, preview3am: false, wasInsideFinalThird: true }),
    ).toEqual({
      mode: "daytime",
      isNightOrPreview: false,
      hasDawnArrived: true,
    });

    const atExactFajr = new Date(baseWindow.fajrUtc.getTime());
    const atFajrWin = computeNightWindow(makkah.lat, makkah.lon, atExactFajr);
    expect(atFajrWin.isInsideFinalThird).toBe(false);
    expect(
      deriveHorizonMode({ window: atFajrWin, preview3am: false, wasInsideFinalThird: true }),
    ).toEqual({
      mode: "daytime",
      isNightOrPreview: false,
      hasDawnArrived: true,
    });

    // High-latitude summer solstice (Oslo) & extreme polar latitude
    const oslo = mustCity("oslo");
    const solstice = new Date("2026-06-21T00:00:00Z");
    const osloWin = computeNightWindow(oslo.lat, oslo.lon, solstice);
    expect(osloWin.isHighLatitudeFallback).toBe(true);
    expect(osloWin.finalThirdStartUtc.getTime()).toBeLessThan(osloWin.fajrUtc.getTime());
    expect(formatLocalNightWindow(osloWin, oslo.timezone)).toMatch(/^\d{2}:\d{2} – \d{2}:\d{2}$/);

    const polarWin = computeNightWindow(85, 10, solstice);
    expect(polarWin.isHighLatitudeFallback).toBe(true);
    expect(polarWin.finalThirdStartUtc.getTime()).toBeLessThan(polarWin.fajrUtc.getTime());
  });

  it("escapes special characters in .ics and maintains CRLF, UTC DTSTART<DTEND, VALARM, and UTF-8", () => {
    const customCity: CuratedCity = {
      id: "al-quds",
      name: "Al-Quds; Old City, Zone\\1\nLine2 — القدس",
      country: "Palestine",
      lat: 31.7767,
      lon: 35.2345,
      timezone: "Asia/Jerusalem",
      region: "emea",
    };
    const now = new Date("2026-12-08T12:00:00Z");
    const window = computeNightWindow(customCity.lat, customCity.lon, now);
    const payload = buildCityIcsPayload(customCity, window, now);

    // Every line ending must be CRLF (\r\n) with no standalone CR or LF
    expect(payload.content.endsWith("\r\n")).toBe(true);
    expect(payload.content.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);

    // Valid UTF-8 round-trip
    const utf8RoundTrip = Buffer.from(payload.content, "utf8").toString("utf8");
    expect(utf8RoundTrip).toBe(payload.content);

    // Escaped city metadata
    expect(payload.content).toContain("Al-Quds\\; Old City\\, Zone\\\\1\\nLine2 — القدس");

    // UTC DTSTART < DTEND and VALARM -PT15M
    const startMatch = /DTSTART:(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z\r\n/.exec(
      payload.content,
    );
    const endMatch = /DTEND:(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z\r\n/.exec(payload.content);
    expect(startMatch).not.toBeNull();
    expect(endMatch).not.toBeNull();
    if (startMatch !== null && endMatch !== null) {
      const startIso = `${startMatch[1]}-${startMatch[2]}-${startMatch[3]}T${startMatch[4]}:${startMatch[5]}:${startMatch[6]}Z`;
      const endIso = `${endMatch[1]}-${endMatch[2]}-${endMatch[3]}T${endMatch[4]}:${endMatch[5]}:${endMatch[6]}Z`;
      expect(Date.parse(startIso)).toBeLessThan(Date.parse(endIso));
    }
    expect(payload.content).toContain("BEGIN:VALARM\r\n");
    expect(payload.content).toContain("TRIGGER:-PT15M\r\n");
    expect(payload.content).toContain("END:VALARM\r\n");
  });

  it("merges snapshot beacons with unknown and duplicate city labels without duplicating or crashing", () => {
    const makkah = mustCity("makkah");
    const snapshot: GlobePresenceSnapshot = {
      totalLightsAwake: 30,
      activeCitiesCount: 4,
      beacons: [
        { cityLabel: "Cairo", shard: "emea", lat: 30.0444, lon: 31.2357, activeCount: 5 },
        { cityLabel: "  cairo ", shard: "emea", lat: 30.0444, lon: 31.2357, activeCount: 7 },
        { cityLabel: "Timbuktu", shard: "emea", lat: 16.7666, lon: -3.0026, activeCount: 4 },
        { cityLabel: "timbuktu", shard: "emea", lat: 16.7666, lon: -3.0026, activeCount: 6 },
        { cityLabel: "Samarkand", shard: "apac", lat: 39.6542, lon: 66.9597, activeCount: 8 },
      ],
      recentArcsCount: 0,
      updatedAt: "2026-12-08T01:30:00.000Z",
    };

    const merged = mergeBeaconsWithCities(snapshot, makkah);
    const cairoBeacons = merged.filter((b) => b.label.toLowerCase() === "cairo");
    const timbuktuBeacons = merged.filter((b) => b.label.toLowerCase() === "timbuktu");
    const samarkandBeacons = merged.filter((b) => b.label.toLowerCase() === "samarkand");

    expect(cairoBeacons).toHaveLength(1);
    expect(cairoBeacons[0]?.activeCount).toBe(12);
    expect(timbuktuBeacons).toHaveLength(1);
    expect(timbuktuBeacons[0]?.activeCount).toBe(10);
    expect(samarkandBeacons).toHaveLength(1);
    expect(samarkandBeacons[0]?.activeCount).toBe(8);
    expect(merged).toHaveLength(CURATED_WORLD_CITIES.length + 2);
  });
});

describe("P2 challenger probes: night-stream.ts", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("ignores malformed frames, non-strings, unknown kinds, and invalid Zod payloads without crashing", () => {
    const sockets: ProbeWebSocket[] = [];
    const arcs: unknown[] = [];
    const snapshots: unknown[] = [];
    const presences: unknown[] = [];

    const client = createNightStreamClient({
      origin: "https://finalthird.example",
      initialCity: { shard: "emea", cityLabel: "Makkah", lat: 21.4225, lon: 39.8262 },
      createWebSocket: (url) => {
        const ws = new ProbeWebSocket(url);
        sockets.push(ws);
        return ws;
      },
      onArc: (a) => arcs.push(a),
      onSnapshot: (s) => snapshots.push(s),
      onPresence: (p) => presences.push(p),
    });

    client.connect();
    const sock = sockets[0];
    if (sock === undefined) throw new Error("Expected socket");
    sock.triggerOpen();

    const invalidInputs: readonly unknown[] = [
      null,
      undefined,
      42,
      new ArrayBuffer(8),
      "",
      "{not-json",
      "[]",
      JSON.stringify({}),
      JSON.stringify({ kind: "unexpected" }),
      JSON.stringify({ kind: "pong", ts: 123 }),
      JSON.stringify({ kind: "arc", arc: { type: "dua", fromLat: 999 } }),
      JSON.stringify({ kind: "presence", snapshot: { totalLightsAwake: -1 } }),
      JSON.stringify({
        kind: "snapshot",
        snapshot: {
          totalLightsAwake: 1,
          activeCitiesCount: 1,
          beacons: [],
          recentArcsCount: 0,
          updatedAt: "2026-12-08T01:30:00.000Z",
        },
        recentArcs: [{ type: "invalid" }],
      }),
    ];

    for (const raw of invalidInputs) {
      expect(parseNightStreamFrame(raw)).toBeNull();
      expect(() => sock.triggerMessageRaw(raw)).not.toThrow();
    }

    expect(arcs).toHaveLength(0);
    expect(snapshots).toHaveLength(0);
    expect(presences).toHaveLength(0);
    expect(client.getState()).toBe("connected");

    // Valid frame after junk still works
    sock.triggerMessageRaw(
      JSON.stringify({
        kind: "arc",
        arc: {
          type: "dua",
          fromCity: "Makkah",
          fromLat: 21.4225,
          fromLon: 39.8262,
          toCity: "Cairo",
          toLat: 30.0444,
          toLon: 31.2357,
          ts: "2026-12-08T01:31:00.000Z",
        },
      }),
    );
    expect(arcs).toHaveLength(1);
    client.dispose();
  });

  it("handles same-shard vs cross-shard switchCity and falls back to reconnect if send throws", () => {
    const sockets: ProbeWebSocket[] = [];
    const client = createNightStreamClient({
      origin: "https://finalthird.example",
      initialCity: { shard: "emea", cityLabel: "Makkah", lat: 21.4225, lon: 39.8262 },
      createWebSocket: (url) => {
        const ws = new ProbeWebSocket(url);
        sockets.push(ws);
        return ws;
      },
    });

    client.connect();
    const sock0 = sockets[0];
    if (sock0 === undefined) throw new Error("Expected sock0");
    sock0.triggerOpen();

    // Same shard: sends presence frame, reuses existing socket
    client.switchCity({ shard: "emea", cityLabel: "London", lat: 51.5074, lon: -0.1278 });
    expect(sockets).toHaveLength(1);
    expect(sock0.closeCalls).toBe(0);
    expect(sock0.sent.at(-1)).toBe(
      JSON.stringify({ kind: "presence", cityLabel: "London", lat: 51.5074, lon: -0.1278 }),
    );

    // Same shard when send throws: reconnects cleanly
    sock0.throwOnSend = true;
    client.switchCity({ shard: "emea", cityLabel: "Cairo", lat: 30.0444, lon: 31.2357 });
    expect(sockets).toHaveLength(2);
    expect(sock0.closeCalls).toBe(1);
    const sock1 = sockets[1];
    if (sock1 === undefined) throw new Error("Expected sock1");
    expect(sock1.url).toContain("shard=emea");
    expect(sock1.url).toContain("cityLabel=Cairo");
    sock1.triggerOpen();

    // Cross-shard: closes old socket and connects to new shard URL
    client.switchCity({ shard: "americas", cityLabel: "Toronto", lat: 43.6532, lon: -79.3832 });
    expect(sock1.closeCalls).toBe(1);
    expect(sockets).toHaveLength(3);
    expect(sockets[2]?.url).toContain("shard=americas");
    expect(sockets[2]?.url).toContain("cityLabel=Toronto");

    client.dispose();
  });

  it("prevents zombie reconnects when dispose() is called while connecting or reconnecting and caps backoff at 30s", () => {
    expect(computeReconnectDelayMs(50)).toBe(30_000);
    expect(computeReconnectDelayMs(1000)).toBe(30_000);
    expect(computeReconnectDelayMs(-5)).toBe(1000);

    // 1. Dispose while connecting
    const connectingSockets: ProbeWebSocket[] = [];
    const clientConnecting = createNightStreamClient({
      origin: "https://finalthird.example",
      initialCity: { shard: "emea", cityLabel: "Makkah", lat: 21.4225, lon: 39.8262 },
      createWebSocket: (url) => {
        const ws = new ProbeWebSocket(url);
        connectingSockets.push(ws);
        return ws;
      },
    });
    clientConnecting.connect();
    expect(clientConnecting.getState()).toBe("connecting");
    clientConnecting.dispose();
    expect(clientConnecting.getState()).toBe("closed");
    expect(connectingSockets[0]?.closeCalls).toBe(1);

    // Late lifecycle callbacks after dispose must not resurrect client
    connectingSockets[0]?.triggerOpen();
    connectingSockets[0]?.triggerDrop();
    vi.advanceTimersByTime(120_000);
    expect(connectingSockets).toHaveLength(1);
    expect(clientConnecting.getState()).toBe("closed");

    // 2. High attempt count backoff cap & dispose while reconnecting
    const scheduledDelays: number[] = [];
    const backoffSockets: ProbeWebSocket[] = [];
    const states: NightStreamConnectionState[] = [];
    const clientBackoff = createNightStreamClient({
      origin: "https://finalthird.example",
      initialCity: { shard: "apac", cityLabel: "Jakarta", lat: -6.2088, lon: 106.8456 },
      createWebSocket: (url) => {
        const ws = new ProbeWebSocket(url);
        backoffSockets.push(ws);
        return ws;
      },
      setTimeoutFn: (fn, ms) => {
        scheduledDelays.push(ms);
        return globalThis.setTimeout(fn, ms);
      },
      onConnectionState: (s) => states.push(s),
    });

    clientBackoff.connect();
    for (let i = 0; i < 50; i += 1) {
      const current = backoffSockets.at(-1);
      if (current === undefined) throw new Error(`Expected socket at iteration ${i}`);
      current.triggerDrop();
      const lastDelay = scheduledDelays.at(-1) ?? 0;
      expect(lastDelay).toBeLessThanOrEqual(30_000);
      expect(Number.isFinite(lastDelay)).toBe(true);
      vi.advanceTimersByTime(lastDelay);
    }
    expect(scheduledDelays.at(-1)).toBe(30_000);
    expect(states.at(-1)).toBe("degraded");

    // Drop one more time to enter pending reconnect timer, then dispose
    backoffSockets.at(-1)?.triggerDrop();
    const countBeforeDispose = backoffSockets.length;
    clientBackoff.dispose();
    expect(clientBackoff.getState()).toBe("closed");
    vi.advanceTimersByTime(120_000);
    expect(backoffSockets).toHaveLength(countBeforeDispose);
  });
});

describe("P2 challenger probes: privacy and purity static invariants", () => {
  it("keeps zero geolocation, zero account storage tokens, and pure horizon/night-stream modules", () => {
    const appRoot = path.resolve(import.meta.dirname, "..");
    const srcFiles = collectSourceFiles(
      path.join(appRoot, "src"),
      new Set([".ts", ".svelte", ".js", ".mjs"]),
    );

    for (const file of srcFiles) {
      const content = readFileSync(file, "utf8");
      expect(content.includes("navigator.geolocation"), `${file} geolocation`).toBe(false);
      // P3: the on-device receipt vault is the sole permitted localStorage user.
      if (!/storage[\\/]receipts\.ts$/.test(file)) {
        expect(/\blocalStorage\b/.test(content), `${file} localStorage`).toBe(false);
      }
      expect(/\bsessionStorage\b/.test(content), `${file} sessionStorage`).toBe(false);
      expect(/\bindexedDB\b/.test(content), `${file} indexedDB`).toBe(false);
      expect(content.includes("document.cookie"), `${file} document.cookie`).toBe(false);
    }

    const horizonSrc = readFileSync(
      path.join(appRoot, "src", "lib", "state", "horizon.ts"),
      "utf8",
    );
    const nightStreamSrc = readFileSync(
      path.join(appRoot, "src", "lib", "ws", "night-stream.ts"),
      "utf8",
    );
    for (const [name, src] of [
      ["horizon.ts", horizonSrc],
      ["night-stream.ts", nightStreamSrc],
    ] as const) {
      expect(/\bDate\.now\b/.test(src), `${name} Date.now`).toBe(false);
      expect(/\bMath\.random\b/.test(src), `${name} Math.random`).toBe(false);
    }
  });
});
