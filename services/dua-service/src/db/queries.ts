import type { DuaCategory, FlagReason } from "@final-third/rpc-types";
import type { DuaId, RegionShard } from "@final-third/shard-router";
import type { DecodedFeedCursor } from "./shard-db.js";

export type DuaRowStatus = "active" | "flagged_paused" | "removed" | "deleted_by_sender";

export interface InsertDuaParams {
  readonly id: DuaId;
  readonly shard: RegionShard;
  readonly category: DuaCategory;
  readonly body: string;
  readonly originCity: string;
  readonly originLat: number | null;
  readonly originLon: number | null;
  readonly receiptTokenHash: string;
  readonly status: "active" | "flagged_paused";
  readonly auditEventId: string | null;
  readonly holdReasonCode: string | null;
  readonly createdAt: string;
  readonly expiresAt: string;
}

export interface DuaFeedRow {
  readonly id: string;
  readonly region_shard: string;
  readonly category: string;
  readonly body: string;
  readonly origin_city: string;
  readonly ameen_count: number;
  readonly created_at: string;
  readonly expires_at: string;
}

export interface DuaAmeenRow {
  readonly id: string;
  readonly region_shard: string;
  readonly origin_city: string;
  readonly origin_lat: number | null;
  readonly origin_lon: number | null;
  readonly status: DuaRowStatus;
  readonly ameen_count: number;
  readonly ameen_cities_json: string;
  readonly expires_at: string;
}

export interface MyDuaRow {
  readonly id: string;
  readonly region_shard: string;
  readonly category: string;
  readonly body: string;
  readonly origin_city: string;
  readonly status: DuaRowStatus;
  readonly ameen_count: number;
  readonly ameen_cities_json: string;
  readonly created_at: string;
  readonly expires_at: string;
}

export interface DuaDeleteRow {
  readonly id: string;
  readonly receipt_token_hash: string;
  readonly status: DuaRowStatus;
}

export interface DuaStatusRow {
  readonly id: string;
  readonly status: DuaRowStatus;
}

export async function insertDuaRow(db: D1Database, params: InsertDuaParams): Promise<void> {
  await db
    .prepare(
      `INSERT INTO duas (
        id, region_shard, category, body, origin_city, origin_lat, origin_lon,
        receipt_token_hash, status, audit_event_id, hold_reason_code,
        ameen_count, ameen_cities_json, created_at, expires_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, '[]', ?, ?)`,
    )
    .bind(
      params.id,
      params.shard,
      params.category,
      params.body,
      params.originCity,
      params.originLat,
      params.originLon,
      params.receiptTokenHash,
      params.status,
      params.auditEventId,
      params.holdReasonCode,
      params.createdAt,
      params.expiresAt,
    )
    .run();
}

export interface QueryNightWatchFeedParams {
  readonly shard: RegionShard;
  readonly nowIso: string;
  readonly limit: number;
  readonly category?: DuaCategory;
  readonly excludeIds?: readonly DuaId[];
  readonly cursor?: DecodedFeedCursor;
}

export async function queryNightWatchFeed(
  db: D1Database,
  params: QueryNightWatchFeedParams,
): Promise<readonly DuaFeedRow[]> {
  const conditions: string[] = ["region_shard = ?", "status = 'active'", "expires_at > ?"];
  const bindings: unknown[] = [params.shard, params.nowIso];

  if (params.category !== undefined) {
    conditions.push("category = ?");
    bindings.push(params.category);
  }

  if (params.excludeIds !== undefined && params.excludeIds.length > 0) {
    const placeholders = params.excludeIds.map(() => "?").join(", ");
    conditions.push(`id NOT IN (${placeholders})`);
    for (const id of params.excludeIds) {
      bindings.push(id);
    }
  }

  if (params.cursor !== undefined) {
    conditions.push("(created_at < ? OR (created_at = ? AND id < ?))");
    bindings.push(params.cursor.createdAt, params.cursor.createdAt, params.cursor.id);
  }

  bindings.push(params.limit + 1);

  const sql = `
    SELECT id, region_shard, category, body, origin_city, ameen_count, created_at, expires_at
    FROM duas
    WHERE ${conditions.join(" AND ")}
    ORDER BY created_at DESC, id DESC
    LIMIT ?
  `;

  const result = await db
    .prepare(sql)
    .bind(...bindings)
    .all<DuaFeedRow>();
  return result.results ?? [];
}

export async function selectDuaForAmeen(
  db: D1Database,
  duaId: DuaId,
  shard: RegionShard,
): Promise<DuaAmeenRow | null> {
  return await db
    .prepare(
      `SELECT id, region_shard, origin_city, origin_lat, origin_lon, status, ameen_count, ameen_cities_json, expires_at
       FROM duas
       WHERE id = ? AND region_shard = ?`,
    )
    .bind(duaId, shard)
    .first<DuaAmeenRow>();
}

export async function insertAmeenReceipt(
  db: D1Database,
  duaId: DuaId,
  voterHash: string,
  watcherCity: string,
  createdAt: string,
): Promise<boolean> {
  const result = await db
    .prepare(
      `INSERT OR IGNORE INTO ameen_receipts (dua_id, voter_hash, watcher_city, created_at)
       VALUES (?, ?, ?, ?)`,
    )
    .bind(duaId, voterHash, watcherCity, createdAt)
    .run();
  return (result.meta?.changes ?? 0) > 0;
}

export async function incrementAmeenCount(
  db: D1Database,
  duaId: DuaId,
  shard: RegionShard,
  watcherCity: string | null,
): Promise<number | null> {
  const row = await db
    .prepare(
      `UPDATE duas
       SET
         ameen_count = ameen_count + 1,
         ameen_cities_json = CASE
           WHEN ? IS NOT NULL
             AND json_array_length(ameen_cities_json) < 12
             AND NOT EXISTS (SELECT 1 FROM json_each(ameen_cities_json) WHERE value = ?)
           THEN json_insert(ameen_cities_json, '$[#]', ?)
           ELSE ameen_cities_json
         END
       WHERE id = ? AND region_shard = ?
       RETURNING ameen_count`,
    )
    .bind(watcherCity, watcherCity, watcherCity, duaId, shard)
    .first<{ readonly ameen_count: number }>();
  return row !== null ? row.ameen_count : null;
}

export async function queryMyDuasByHashes(
  db: D1Database,
  shard: RegionShard,
  receiptHashes: readonly string[],
): Promise<readonly MyDuaRow[]> {
  if (receiptHashes.length === 0) {
    return [];
  }
  const placeholders = receiptHashes.map(() => "?").join(", ");
  const sql = `
    SELECT id, region_shard, category, body, origin_city, status, ameen_count, ameen_cities_json, created_at, expires_at
    FROM duas
    WHERE region_shard = ? AND receipt_token_hash IN (${placeholders}) AND status != 'deleted_by_sender'
    ORDER BY created_at DESC, id DESC
  `;
  const result = await db
    .prepare(sql)
    .bind(shard, ...receiptHashes)
    .all<MyDuaRow>();
  return result.results ?? [];
}

export async function selectDuaForDelete(
  db: D1Database,
  duaId: DuaId,
  shard: RegionShard,
): Promise<DuaDeleteRow | null> {
  return await db
    .prepare(
      `SELECT id, receipt_token_hash, status
       FROM duas
       WHERE id = ? AND region_shard = ?`,
    )
    .bind(duaId, shard)
    .first<DuaDeleteRow>();
}

export async function softDeleteDuaById(
  db: D1Database,
  duaId: DuaId,
  shard: RegionShard,
): Promise<boolean> {
  const result = await db
    .prepare(
      `UPDATE duas
       SET status = 'deleted_by_sender', body = '[deleted]', origin_lat = NULL, origin_lon = NULL
       WHERE id = ? AND region_shard = ? AND status != 'deleted_by_sender'`,
    )
    .bind(duaId, shard)
    .run();
  return (result.meta?.changes ?? 0) > 0;
}

export async function selectDuaStatus(
  db: D1Database,
  duaId: DuaId,
  shard: RegionShard,
): Promise<DuaStatusRow | null> {
  return await db
    .prepare(`SELECT id, status FROM duas WHERE id = ? AND region_shard = ?`)
    .bind(duaId, shard)
    .first<DuaStatusRow>();
}

export async function insertDuaFlag(
  db: D1Database,
  duaId: DuaId,
  reporterHash: string,
  reason: FlagReason,
  createdAt: string,
): Promise<boolean> {
  const result = await db
    .prepare(
      `INSERT OR IGNORE INTO dua_flags (dua_id, reporter_hash, reason, created_at)
       VALUES (?, ?, ?, ?)`,
    )
    .bind(duaId, reporterHash, reason, createdAt)
    .run();
  return (result.meta?.changes ?? 0) > 0;
}

export async function countDuaFlags(db: D1Database, duaId: DuaId): Promise<number> {
  const row = await db
    .prepare(`SELECT COUNT(*) AS cnt FROM dua_flags WHERE dua_id = ?`)
    .bind(duaId)
    .first<{ readonly cnt: number | string }>();
  return Number(row?.cnt ?? 0);
}

export async function holdDuaForFlags(
  db: D1Database,
  duaId: DuaId,
  shard: RegionShard,
): Promise<boolean> {
  const result = await db
    .prepare(
      `UPDATE duas
       SET status = 'flagged_paused'
       WHERE id = ? AND region_shard = ? AND status = 'active'`,
    )
    .bind(duaId, shard)
    .run();
  return (result.meta?.changes ?? 0) > 0;
}

export async function approveModerationById(
  db: D1Database,
  duaId: DuaId,
  shard: RegionShard,
): Promise<number> {
  const result = await db
    .prepare(
      `UPDATE duas
       SET status = 'active'
       WHERE id = ? AND region_shard = ? AND status IN ('flagged_paused', 'active')`,
    )
    .bind(duaId, shard)
    .run();
  return result.meta?.changes ?? 0;
}

export async function approveModerationByAuditEvent(
  db: D1Database,
  auditEventId: string,
  shard: RegionShard,
): Promise<number> {
  const result = await db
    .prepare(
      `UPDATE duas
       SET status = 'active'
       WHERE audit_event_id = ? AND region_shard = ? AND status IN ('flagged_paused', 'active')`,
    )
    .bind(auditEventId, shard)
    .run();
  return result.meta?.changes ?? 0;
}

export async function removeModerationById(
  db: D1Database,
  duaId: DuaId,
  shard: RegionShard,
): Promise<number> {
  const result = await db
    .prepare(
      `UPDATE duas
       SET status = 'removed', body = '[removed]', origin_lat = NULL, origin_lon = NULL
       WHERE id = ? AND region_shard = ? AND status != 'deleted_by_sender'`,
    )
    .bind(duaId, shard)
    .run();
  return result.meta?.changes ?? 0;
}

export async function removeModerationByAuditEvent(
  db: D1Database,
  auditEventId: string,
  shard: RegionShard,
): Promise<number> {
  const result = await db
    .prepare(
      `UPDATE duas
       SET status = 'removed', body = '[removed]', origin_lat = NULL, origin_lon = NULL
       WHERE audit_event_id = ? AND region_shard = ? AND status != 'deleted_by_sender'`,
    )
    .bind(auditEventId, shard)
    .run();
  return result.meta?.changes ?? 0;
}
