import { DatabaseSync, type SQLInputValue, type SQLOutputValue } from "node:sqlite";
import { REGION_SHARDS, type RegionShard } from "@final-third/rpc-types";
import { vi } from "vitest";

export const FIXED_NOW = new Date("2026-12-08T03:00:00.000Z");

const OriginalResponse = globalThis.Response;

export function installCloudflareRuntimeMocks(): () => void {
  const MockResponse = class extends OriginalResponse {
    override readonly webSocket: WebSocket | null;

    constructor(body?: BodyInit | null, init?: ResponseInit & { webSocket?: WebSocket }) {
      if (init?.status === 101) {
        super(null, { status: 200, headers: init.headers });
        Object.defineProperty(this, "status", { value: 101 });
        this.webSocket = init.webSocket ?? null;
      } else {
        super(body, init);
        this.webSocket = null;
      }
    }
  };

  class PairWebSocket {
    peer: PairWebSocket | null = null;
    readyState = 1;
    readonly receivedMessages: string[] = [];
    closedInfo: { code: number; reason: string } | null = null;
    private attachment: unknown = null;

    send(data: string | ArrayBuffer | ArrayBufferView): void {
      if (this.readyState !== 1) {
        throw new Error("WebSocket is not open");
      }
      const text =
        typeof data === "string"
          ? data
          : new TextDecoder().decode(data instanceof ArrayBuffer ? data : data.buffer);
      if (this.peer !== null) {
        this.peer.receivedMessages.push(text);
      }
    }

    close(code = 1000, reason = "closed"): void {
      if (this.readyState === 3) {
        return;
      }
      this.readyState = 3;
      this.closedInfo = { code, reason };
      if (this.peer !== null && this.peer.readyState !== 3) {
        this.peer.readyState = 3;
        this.peer.closedInfo = { code, reason };
      }
    }

    serializeAttachment(value: unknown): void {
      this.attachment = structuredClone(value);
    }

    deserializeAttachment(): unknown {
      return structuredClone(this.attachment);
    }

    parsedReceived<T = Record<string, unknown>>(): T[] {
      return this.receivedMessages.map((raw) => JSON.parse(raw) as T);
    }
  }

  class MockWebSocketPair {
    0: PairWebSocket;
    1: PairWebSocket;

    constructor() {
      const client = new PairWebSocket();
      const server = new PairWebSocket();
      client.peer = server;
      server.peer = client;
      this[0] = client;
      this[1] = server;
    }
  }

  vi.stubGlobal("Response", MockResponse);
  vi.stubGlobal("WebSocketPair", MockWebSocketPair);

  return () => {
    vi.unstubAllGlobals();
  };
}

export type MockSocket = WebSocket & {
  readonly receivedMessages: string[];
  readonly closedInfo: { code: number; reason: string } | null;
  parsedReceived<T = Record<string, unknown>>(): T[];
};

function toSqlInput(value: unknown): SQLInputValue {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "bigint" ||
    value instanceof Uint8Array
  ) {
    return value;
  }
  if (value === undefined) {
    return null;
  }
  return String(value);
}

function toPlainRow<T>(row: Record<string, SQLOutputValue>): T {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    out[key] = typeof value === "bigint" ? Number(value) : value;
  }
  return out as T;
}

class InMemorySqlStorage {
  readonly db: DatabaseSync;

  constructor() {
    this.db = new DatabaseSync(":memory:");
  }

  exec<T = Record<string, SqlStorageValue>>(
    query: string,
    ...bindings: unknown[]
  ): {
    toArray(): T[];
    one(): T;
  } {
    const trimmed = query.trim();
    if (bindings.length === 0 && trimmed.toUpperCase().startsWith("CREATE")) {
      this.db.exec(query);
      return {
        toArray: () => [],
        one: () => {
          throw new Error("No rows returned");
        },
      };
    }

    const stmt = this.db.prepare(query);
    const sqlBindings = bindings.map(toSqlInput);
    const upper = trimmed.toUpperCase();
    if (upper.startsWith("SELECT") || upper.includes("RETURNING")) {
      const rows = stmt.all(...sqlBindings).map((row) => toPlainRow<T>(row));
      return {
        toArray: () => rows,
        one: () => {
          const first = rows[0];
          if (first === undefined) {
            throw new Error("Expected at least one row");
          }
          return first;
        },
      };
    }

    stmt.run(...sqlBindings);
    return {
      toArray: () => [],
      one: () => {
        throw new Error("No rows returned");
      },
    };
  }

  close(): void {
    this.db.close();
  }
}

export class MockDurableObjectState {
  readonly sqlStorage = new InMemorySqlStorage();
  private sockets: WebSocket[] = [];
  readonly storage: { sql: InMemorySqlStorage };

  constructor() {
    this.storage = { sql: this.sqlStorage };
  }

  blockConcurrencyWhile<T>(fn: () => Promise<T>): Promise<T> {
    return fn();
  }

  acceptWebSocket(ws: WebSocket): void {
    this.sockets.push(ws);
  }

  getWebSockets(): WebSocket[] {
    return this.sockets.filter((ws) => ws.readyState === 1);
  }

  closeAll(): void {
    this.sockets = [];
    this.sqlStorage.close();
  }
}

export interface HubInstance {
  fetch(request: Request): Promise<Response>;
  webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void>;
  webSocketClose(ws: WebSocket, code: number, reason: string, wasClean: boolean): Promise<void>;
  webSocketError(ws: WebSocket, error: unknown): Promise<void>;
  pushArc(arc: unknown): Promise<void>;
  broadcastLiveArc(arc: unknown): Promise<void>;
  getRegionSnapshot(): Promise<unknown>;
}

export async function createNightHubTestHarness(options?: { now?: () => Date }) {
  const now = options?.now ?? (() => FIXED_NOW);
  const { NightBandHub, NightHubService } = await import("../src/index.js");

  const states = new Map<string, MockDurableObjectState>();
  const hubs = new Map<string, InstanceType<typeof NightBandHub>>();
  const requestedNames: string[] = [];

  for (const shard of REGION_SHARDS) {
    const name = `hub-${shard}`;
    const state = new MockDurableObjectState();
    states.set(name, state);
    hubs.set(name, new NightBandHub(state as unknown as DurableObjectState, {} as Env, { now }));
  }

  const getHubByName = (name: string) => {
    requestedNames.push(name);
    let hub = hubs.get(name);
    if (hub === undefined) {
      let state = states.get(name);
      if (state === undefined) {
        state = new MockDurableObjectState();
        states.set(name, state);
      }
      hub = new NightBandHub(state as unknown as DurableObjectState, {} as Env, { now });
      hubs.set(name, hub);
    }
    return hub;
  };

  const env: Env = {
    NIGHT_BAND_HUB: {
      getByName: getHubByName,
    } as unknown as Env["NIGHT_BAND_HUB"],
  };

  const service = new NightHubService({} as ExecutionContext, env, { now });

  return {
    env,
    service,
    requestedNames,
    getState(shard: RegionShard): MockDurableObjectState {
      const state = states.get(`hub-${shard}`);
      if (state === undefined) {
        throw new Error(`Missing state for ${shard}`);
      }
      return state;
    },
    getHub(shard: RegionShard): InstanceType<typeof NightBandHub> {
      const hub = hubs.get(`hub-${shard}`);
      if (hub === undefined) {
        throw new Error(`Missing hub for ${shard}`);
      }
      return hub;
    },
    evictHub(shard: RegionShard): InstanceType<typeof NightBandHub> {
      const name = `hub-${shard}`;
      const state = states.get(name);
      if (state === undefined) {
        throw new Error(`Missing state for ${shard}`);
      }
      const fresh = new NightBandHub(state as unknown as DurableObjectState, env, { now });
      hubs.set(name, fresh);
      return fresh;
    },
    countStoredArcs(shard: RegionShard): number {
      const state = states.get(`hub-${shard}`);
      if (state === undefined) return 0;
      const row = state.sqlStorage.db.prepare("SELECT COUNT(*) AS cnt FROM recent_arcs").get() as
        | { cnt: number | bigint }
        | undefined;
      return Number(row?.cnt ?? 0);
    },
    closeAll(): void {
      for (const state of states.values()) {
        state.closeAll();
      }
    },
  };
}
