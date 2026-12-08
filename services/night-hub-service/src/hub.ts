import { DurableObject } from "cloudflare:workers";
import { AppError, toErrorResponse } from "@final-third/errors";
import {
  type GlobePresenceSnapshot,
  type GlobeRecentArc,
  globeRecentArcSchema,
} from "@final-third/rpc-types";
import {
  applyPresenceUpdate,
  buildPresenceSnapshot,
  MAX_RECENT_ARCS,
  parseShardFromUrl,
  parseSocketAttachment,
  parseWsClientMessage,
  parseWsConnectionAttachment,
  type SocketPresenceAttachment,
} from "./validation.js";

interface RecentArcRow extends Record<string, SqlStorageValue> {
  type: string;
  from_city: string;
  from_lat: number;
  from_lon: number;
  to_city: string;
  to_lat: number;
  to_lon: number;
  ts: string;
}

export interface NightBandHubDeps {
  readonly now?: () => Date;
}

export class NightBandHub extends DurableObject<Env> {
  private readonly now: () => Date;

  constructor(ctx: DurableObjectState, env: Env, deps: NightBandHubDeps = {}) {
    super(ctx, env);
    this.now = deps.now ?? (() => new Date());
    this.ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS recent_arcs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          type TEXT NOT NULL CHECK (type IN ('dua', 'ameen')),
          from_city TEXT NOT NULL,
          from_lat REAL NOT NULL,
          from_lon REAL NOT NULL,
          to_city TEXT NOT NULL,
          to_lat REAL NOT NULL,
          to_lon REAL NOT NULL,
          ts TEXT NOT NULL
        );
      `);
    });
  }

  override async fetch(request: Request): Promise<Response> {
    const upgrade = request.headers.get("upgrade");
    if (upgrade === null || upgrade.toLowerCase() !== "websocket") {
      return toErrorResponse(AppError.validation("Expected Upgrade: websocket header."));
    }

    const url = new URL(request.url);
    const shardResult = parseShardFromUrl(url);
    if (!shardResult.ok) {
      return toErrorResponse(shardResult.error);
    }

    const attachment = parseWsConnectionAttachment(
      url,
      shardResult.value,
      this.now().toISOString(),
    );

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];

    this.ctx.acceptWebSocket(server);
    server.serializeAttachment(attachment);

    const snapshot = this.getRegionSnapshotSync();
    this.safeSend(server, {
      kind: "snapshot",
      snapshot,
      recentArcs: snapshot.recentArcs ?? [],
    });
    this.broadcastFrame({ kind: "presence", snapshot }, server);

    return new Response(null, {
      status: 101,
      webSocket: client,
    });
  }

  override async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const parsed = parseWsClientMessage(message);
    if (parsed === null) {
      return;
    }

    if (parsed.kind === "ping") {
      this.safeSend(ws, { kind: "pong", ts: this.now().toISOString() });
      return;
    }

    const current = parseSocketAttachment(ws.deserializeAttachment());
    if (current === null) {
      return;
    }

    const updated = applyPresenceUpdate(current, parsed);
    ws.serializeAttachment(updated);
    const snapshot = this.getRegionSnapshotSync();
    this.broadcastFrame({ kind: "presence", snapshot });
  }

  override async webSocketClose(
    ws: WebSocket,
    code: number,
    _reason: string,
    _wasClean: boolean,
  ): Promise<void> {
    try {
      ws.close(code >= 1000 && code <= 4999 ? code : 1000, "closed");
    } catch {
      // Socket may already be closed by the runtime.
    }
    const snapshot = this.getRegionSnapshotSync(ws);
    this.broadcastFrame({ kind: "presence", snapshot }, ws);
  }

  override async webSocketError(ws: WebSocket, _error: unknown): Promise<void> {
    try {
      ws.close(1011, "error");
    } catch {
      // Socket may already be closed by the runtime.
    }
    const snapshot = this.getRegionSnapshotSync(ws);
    this.broadcastFrame({ kind: "presence", snapshot }, ws);
  }

  async pushArc(rawArc: GlobeRecentArc): Promise<void> {
    const arc = globeRecentArcSchema.parse(rawArc);
    this.ctx.storage.sql.exec(
      `INSERT INTO recent_arcs (type, from_city, from_lat, from_lon, to_city, to_lat, to_lon, ts)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      arc.type,
      arc.fromCity,
      arc.fromLat,
      arc.fromLon,
      arc.toCity,
      arc.toLat,
      arc.toLon,
      arc.ts,
    );
    this.ctx.storage.sql.exec(
      `DELETE FROM recent_arcs
       WHERE id NOT IN (SELECT id FROM recent_arcs ORDER BY id DESC LIMIT ?)`,
      MAX_RECENT_ARCS,
    );
    this.broadcastFrame({ kind: "arc", arc });
  }

  async broadcastLiveArc(rawArc: GlobeRecentArc): Promise<void> {
    const arc = globeRecentArcSchema.parse(rawArc);
    this.broadcastFrame({ kind: "arc", arc });
  }

  async getRegionSnapshot(): Promise<GlobePresenceSnapshot> {
    return this.getRegionSnapshotSync();
  }

  getRegionSnapshotSync(excludeWs?: WebSocket): GlobePresenceSnapshot {
    const attachments: SocketPresenceAttachment[] = [];
    for (const socket of this.ctx.getWebSockets()) {
      if (excludeWs !== undefined && socket === excludeWs) {
        continue;
      }
      const attachment = parseSocketAttachment(socket.deserializeAttachment());
      if (attachment !== null) {
        attachments.push(attachment);
      }
    }

    const rows = this.ctx.storage.sql
      .exec<RecentArcRow>(
        `SELECT type, from_city, from_lat, from_lon, to_city, to_lat, to_lon, ts
         FROM recent_arcs
         ORDER BY id DESC
         LIMIT ?`,
        MAX_RECENT_ARCS,
      )
      .toArray();

    const recentArcs: GlobeRecentArc[] = [];
    for (const row of rows) {
      const parsed = globeRecentArcSchema.safeParse({
        type: row.type,
        fromCity: row.from_city,
        fromLat: row.from_lat,
        fromLon: row.from_lon,
        toCity: row.to_city,
        toLat: row.to_lat,
        toLon: row.to_lon,
        ts: row.ts,
      });
      if (parsed.success) {
        recentArcs.push(parsed.data);
      }
    }

    return buildPresenceSnapshot({
      attachments,
      recentArcs,
      updatedAt: this.now().toISOString(),
    });
  }

  private safeSend(ws: WebSocket, payload: unknown): void {
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // Ignore send errors on closing/disconnected sockets.
    }
  }

  private broadcastFrame(payload: unknown, excludeWs?: WebSocket): void {
    const encoded = JSON.stringify(payload);
    for (const socket of this.ctx.getWebSockets()) {
      if (excludeWs !== undefined && socket === excludeWs) {
        continue;
      }
      try {
        socket.send(encoded);
      } catch {
        // Ignore send errors on closing/disconnected sockets.
      }
    }
  }
}
