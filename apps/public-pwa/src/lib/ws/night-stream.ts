import {
  type GlobePresenceSnapshot,
  type GlobeRecentArc,
  globePresenceSnapshotSchema,
  globeRecentArcSchema,
  type RegionShard,
} from "@final-third/rpc-types";

export type NightStreamConnectionState =
  | "connecting"
  | "connected"
  | "reconnecting"
  | "degraded"
  | "offline"
  | "closed";

export interface NightStreamCityParams {
  readonly shard: RegionShard;
  readonly cityLabel: string;
  readonly lat: number;
  readonly lon: number;
}

export type NightStreamServerFrame =
  | {
      readonly kind: "snapshot";
      readonly snapshot: GlobePresenceSnapshot;
      readonly recentArcs: readonly GlobeRecentArc[];
    }
  | {
      readonly kind: "presence";
      readonly snapshot: GlobePresenceSnapshot;
    }
  | {
      readonly kind: "arc";
      readonly arc: GlobeRecentArc;
    }
  | {
      readonly kind: "pong";
      readonly ts: string;
    };

export interface WebSocketLike {
  readonly readyState: number;
  onopen: ((event: unknown) => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onerror: ((event: unknown) => void) | null;
  onclose: ((event: unknown) => void) | null;
  send(data: string): void;
  close(code?: number, reason?: string): void;
}

export interface NightStreamClientOptions {
  readonly origin: string;
  readonly initialCity: NightStreamCityParams;
  readonly createWebSocket?: (url: string) => WebSocketLike;
  readonly isOnline?: () => boolean;
  readonly setTimeoutFn?: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  readonly clearTimeoutFn?: (id: ReturnType<typeof setTimeout>) => void;
  readonly setIntervalFn?: (fn: () => void, ms: number) => ReturnType<typeof setInterval>;
  readonly clearIntervalFn?: (id: ReturnType<typeof setInterval>) => void;
  readonly heartbeatIntervalMs?: number;
  readonly baseReconnectMs?: number;
  readonly maxReconnectMs?: number;
  readonly maxRetriesBeforeDegraded?: number;
  readonly onSnapshot?: (
    snapshot: GlobePresenceSnapshot,
    recentArcs: readonly GlobeRecentArc[],
  ) => void;
  readonly onPresence?: (snapshot: GlobePresenceSnapshot) => void;
  readonly onArc?: (arc: GlobeRecentArc) => void;
  readonly onConnectionState?: (state: NightStreamConnectionState) => void;
}

export interface NightStreamClient {
  connect(): void;
  switchCity(nextCity: NightStreamCityParams): void;
  setOnline(online: boolean): void;
  dispose(): void;
  getState(): NightStreamConnectionState;
}

const WS_READY_STATE_OPEN = 1;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function buildGlobeWsUrl(origin: string, params: NightStreamCityParams): string {
  const url = new URL(origin);
  if (url.protocol === "https:") {
    url.protocol = "wss:";
  } else if (url.protocol === "http:") {
    url.protocol = "ws:";
  }
  url.pathname = "/api/globe/ws";
  url.search = "";
  url.searchParams.set("shard", params.shard);
  url.searchParams.set("cityLabel", params.cityLabel);
  url.searchParams.set("lat", String(params.lat));
  url.searchParams.set("lon", String(params.lon));
  return url.toString();
}

export function parseNightStreamFrame(raw: unknown): NightStreamServerFrame | null {
  if (typeof raw !== "string") {
    return null;
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!isRecord(json) || typeof json.kind !== "string") {
    return null;
  }

  if (json.kind === "snapshot") {
    const snapRes = globePresenceSnapshotSchema.safeParse(json.snapshot);
    if (!snapRes.success) return null;

    let recentArcs: readonly GlobeRecentArc[] = snapRes.data.recentArcs ?? [];
    if (Array.isArray(json.recentArcs)) {
      const parsedArcs: GlobeRecentArc[] = [];
      for (const item of json.recentArcs) {
        const arcRes = globeRecentArcSchema.safeParse(item);
        if (!arcRes.success) return null;
        parsedArcs.push(arcRes.data);
      }
      recentArcs = parsedArcs;
    }

    return {
      kind: "snapshot",
      snapshot: snapRes.data,
      recentArcs,
    };
  }

  if (json.kind === "presence") {
    const snapRes = globePresenceSnapshotSchema.safeParse(json.snapshot);
    if (!snapRes.success) return null;
    return {
      kind: "presence",
      snapshot: snapRes.data,
    };
  }

  if (json.kind === "arc") {
    const arcRes = globeRecentArcSchema.safeParse(json.arc);
    if (!arcRes.success) return null;
    return {
      kind: "arc",
      arc: arcRes.data,
    };
  }

  if (json.kind === "pong" && typeof json.ts === "string") {
    return {
      kind: "pong",
      ts: json.ts,
    };
  }

  return null;
}

export function computeReconnectDelayMs(attempt: number, baseMs = 1000, maxMs = 30_000): number {
  const safeAttempt = Math.max(0, Math.floor(attempt));
  return Math.min(maxMs, baseMs * 2 ** safeAttempt);
}

export function createNightStreamClient(options: NightStreamClientOptions): NightStreamClient {
  const createSocket =
    options.createWebSocket ?? ((url: string) => new WebSocket(url) as unknown as WebSocketLike);
  const checkOnline = options.isOnline ?? (() => true);
  const setTimer = options.setTimeoutFn ?? ((fn, ms) => globalThis.setTimeout(fn, ms));
  const clearTimer = options.clearTimeoutFn ?? ((id) => globalThis.clearTimeout(id));
  const setHeartbeat = options.setIntervalFn ?? ((fn, ms) => globalThis.setInterval(fn, ms));
  const clearHeartbeat = options.clearIntervalFn ?? ((id) => globalThis.clearInterval(id));

  const heartbeatMs = options.heartbeatIntervalMs ?? 25_000;
  const baseReconnectMs = options.baseReconnectMs ?? 1000;
  const maxReconnectMs = options.maxReconnectMs ?? 30_000;
  const maxRetriesBeforeDegraded = options.maxRetriesBeforeDegraded ?? 2;

  let currentCity: NightStreamCityParams = options.initialCity;
  let state: NightStreamConnectionState = "closed";
  let disposed = false;
  let attempt = 0;
  let socket: WebSocketLike | null = null;
  let reconnectTimerId: ReturnType<typeof setTimeout> | null = null;
  let heartbeatTimerId: ReturnType<typeof setInterval> | null = null;

  function updateState(next: NightStreamConnectionState): void {
    if (state === next) return;
    state = next;
    options.onConnectionState?.(next);
  }

  function stopTimers(): void {
    if (reconnectTimerId !== null) {
      clearTimer(reconnectTimerId);
      reconnectTimerId = null;
    }
    if (heartbeatTimerId !== null) {
      clearHeartbeat(heartbeatTimerId);
      heartbeatTimerId = null;
    }
  }

  function detachAndCloseSocket(): void {
    if (socket === null) return;
    const prev = socket;
    socket = null;
    prev.onopen = null;
    prev.onmessage = null;
    prev.onerror = null;
    prev.onclose = null;
    try {
      prev.close(1000, "client-reset");
    } catch {
      // Ignore errors from already-closed sockets.
    }
  }

  function scheduleReconnect(): void {
    if (disposed || reconnectTimerId !== null) return;
    if (!checkOnline()) {
      updateState("offline");
      return;
    }
    const delayMs = computeReconnectDelayMs(attempt, baseReconnectMs, maxReconnectMs);
    attempt += 1;
    updateState(attempt >= maxRetriesBeforeDegraded ? "degraded" : "reconnecting");
    reconnectTimerId = setTimer(() => {
      reconnectTimerId = null;
      connect();
    }, delayMs);
  }

  function startHeartbeat(activeSocket: WebSocketLike): void {
    if (heartbeatTimerId !== null) {
      clearHeartbeat(heartbeatTimerId);
    }
    heartbeatTimerId = setHeartbeat(() => {
      if (disposed || socket !== activeSocket || activeSocket.readyState !== WS_READY_STATE_OPEN) {
        return;
      }
      try {
        activeSocket.send(JSON.stringify({ kind: "ping" }));
      } catch {
        // Let onclose handle reconnect.
      }
    }, heartbeatMs);
  }

  function connect(): void {
    if (disposed) return;
    if (!checkOnline()) {
      stopTimers();
      detachAndCloseSocket();
      updateState("offline");
      return;
    }

    stopTimers();
    detachAndCloseSocket();
    updateState(attempt === 0 ? "connecting" : state);

    const url = buildGlobeWsUrl(options.origin, currentCity);
    let nextSocket: WebSocketLike;
    try {
      nextSocket = createSocket(url);
    } catch {
      scheduleReconnect();
      return;
    }

    socket = nextSocket;

    nextSocket.onopen = () => {
      if (disposed || socket !== nextSocket) return;
      attempt = 0;
      updateState("connected");
      startHeartbeat(nextSocket);
    };

    nextSocket.onmessage = (event) => {
      if (disposed || socket !== nextSocket) return;
      const frame = parseNightStreamFrame(event.data);
      if (frame === null) return;
      switch (frame.kind) {
        case "snapshot":
          options.onSnapshot?.(frame.snapshot, frame.recentArcs);
          break;
        case "presence":
          options.onPresence?.(frame.snapshot);
          break;
        case "arc":
          options.onArc?.(frame.arc);
          break;
        case "pong":
          break;
      }
    };

    nextSocket.onerror = () => {
      // Non-fatal: WebSocket error events precede onclose; avoid unhandled rejection.
    };

    nextSocket.onclose = () => {
      if (socket !== nextSocket) return;
      socket = null;
      if (heartbeatTimerId !== null) {
        clearHeartbeat(heartbeatTimerId);
        heartbeatTimerId = null;
      }
      if (disposed) {
        updateState("closed");
        return;
      }
      scheduleReconnect();
    };
  }

  function switchCity(nextCity: NightStreamCityParams): void {
    if (disposed) return;
    const sameShard = nextCity.shard === currentCity.shard;
    currentCity = nextCity;

    if (sameShard && socket !== null && socket.readyState === WS_READY_STATE_OPEN) {
      try {
        socket.send(
          JSON.stringify({
            kind: "presence",
            cityLabel: nextCity.cityLabel,
            lat: nextCity.lat,
            lon: nextCity.lon,
          }),
        );
        return;
      } catch {
        // Fall through to full reconnect on send error.
      }
    }

    attempt = 0;
    connect();
  }

  function setOnline(online: boolean): void {
    if (disposed) return;
    if (!online) {
      stopTimers();
      detachAndCloseSocket();
      updateState("offline");
      return;
    }
    if (state === "offline" || state === "degraded") {
      attempt = 0;
      connect();
    }
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    stopTimers();
    detachAndCloseSocket();
    updateState("closed");
  }

  return {
    connect,
    switchCity,
    setOnline,
    dispose,
    getState: () => state,
  };
}
