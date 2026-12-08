import type { DuaCategory, ModerationResolution, RegionShard } from "@final-third/rpc-types";
import type { DecodedKeysetCursor } from "./validation.js";

export type TriggerSource = "ai_flagged" | "user_report";
export type QueueStatus = "pending" | "resolved";

export interface InsertModerationQueueRow {
  readonly id: string;
  readonly duaId: string | null;
  readonly auditEventId: string;
  readonly shard: RegionShard;
  readonly triggerSource: TriggerSource;
  readonly reasonCode: string;
  readonly ruleOrModelVersion: string;
  readonly aiConfidence: number | null;
  readonly previewText: string;
  readonly textSha256: string;
  readonly originCity?: string;
  readonly category: DuaCategory;
  readonly createdAt: string;
}

export interface ModerationQueueDbRow {
  readonly id: string;
  readonly dua_id: string | null;
  readonly audit_event_id: string;
  readonly region_shard: RegionShard;
  readonly trigger_source: TriggerSource;
  readonly reason_code: string;
  readonly rule_or_model_version: string;
  readonly ai_confidence: number | null;
  readonly preview_text: string;
  readonly text_sha256: string;
  readonly origin_city: string;
  readonly category: DuaCategory;
  readonly status: QueueStatus;
  readonly resolution: ModerationResolution | null;
  readonly reason_note: string | null;
  readonly created_at: string;
  readonly resolved_at: string | null;
  readonly resolved_by: string | null;
}

export interface QueryModerationQueueParams {
  readonly shard?: RegionShard;
  readonly status?: QueueStatus;
  readonly limit: number;
  readonly cursor?: DecodedKeysetCursor;
}

export interface ResolveQueueItemParams {
  readonly queueItemId: string;
  readonly shard: RegionShard;
  readonly resolution: ModerationResolution;
  readonly reasonNote: string;
  readonly resolvedAt: string;
  readonly resolvedBy: string;
}

export async function insertModerationQueueItem(
  db: D1Database,
  row: InsertModerationQueueRow,
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO moderation_queue (
        id, dua_id, audit_event_id, region_shard, trigger_source,
        reason_code, rule_or_model_version, ai_confidence,
        preview_text, text_sha256, origin_city, category,
        status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
    )
    .bind(
      row.id,
      row.duaId,
      row.auditEventId,
      row.shard,
      row.triggerSource,
      row.reasonCode,
      row.ruleOrModelVersion,
      row.aiConfidence,
      row.previewText,
      row.textSha256,
      row.originCity ?? "Somewhere on Earth",
      row.category,
      row.createdAt,
    )
    .run();
}

export async function queryModerationQueue(
  db: D1Database,
  params: QueryModerationQueueParams,
): Promise<readonly ModerationQueueDbRow[]> {
  const conditions: string[] = [];
  const bindings: unknown[] = [];

  if (params.shard !== undefined) {
    conditions.push("region_shard = ?");
    bindings.push(params.shard);
  }

  if (params.status !== undefined) {
    conditions.push("status = ?");
    bindings.push(params.status);
  }

  if (params.cursor !== undefined) {
    conditions.push("(created_at < ? OR (created_at = ? AND id < ?))");
    bindings.push(params.cursor.createdAt, params.cursor.createdAt, params.cursor.id);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  bindings.push(params.limit + 1);

  const sql = `
    SELECT
      id, dua_id, audit_event_id, region_shard, trigger_source,
      reason_code, rule_or_model_version, ai_confidence,
      preview_text, text_sha256, origin_city, category,
      status, resolution, reason_note, created_at, resolved_at, resolved_by
    FROM moderation_queue
    ${whereClause}
    ORDER BY created_at DESC, id DESC
    LIMIT ?
  `;

  const result = await db
    .prepare(sql)
    .bind(...bindings)
    .all<ModerationQueueDbRow>();

  return result.results ?? [];
}

export async function selectModerationQueueItem(
  db: D1Database,
  queueItemId: string,
  shard: RegionShard,
): Promise<ModerationQueueDbRow | null> {
  return db
    .prepare(
      `SELECT
        id, dua_id, audit_event_id, region_shard, trigger_source,
        reason_code, rule_or_model_version, ai_confidence,
        preview_text, text_sha256, origin_city, category,
        status, resolution, reason_note, created_at, resolved_at, resolved_by
      FROM moderation_queue
      WHERE id = ? AND region_shard = ?`,
    )
    .bind(queueItemId, shard)
    .first<ModerationQueueDbRow>();
}

export async function resolveModerationQueueItem(
  db: D1Database,
  params: ResolveQueueItemParams,
): Promise<number> {
  const result = await db
    .prepare(
      `UPDATE moderation_queue
       SET
         status = 'resolved',
         resolution = ?,
         reason_note = ?,
         resolved_at = ?,
         resolved_by = ?,
         preview_text = '[resolved]'
       WHERE id = ? AND region_shard = ? AND status = 'pending'`,
    )
    .bind(
      params.resolution,
      params.reasonNote,
      params.resolvedAt,
      params.resolvedBy,
      params.queueItemId,
      params.shard,
    )
    .run();

  return result.meta.changes ?? 0;
}
