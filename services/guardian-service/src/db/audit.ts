import type { AdabDecisionKind, ModerationResolution, RegionShard } from "@final-third/rpc-types";
import type { DecodedKeysetCursor } from "./validation.js";

export type AuditActorType = "system_rule" | "workers_ai" | "moderator";
export type AuditDecisionValue = AdabDecisionKind | ModerationResolution | "control_change";

const PUBLIC_AUDIT_DECISIONS = [
  "approved",
  "soft_rejected",
  "flagged_review",
  "crisis_intercept",
  "approve",
  "remove",
  "confirm_crisis_hold",
] as const;

export interface InsertAuditEventRow {
  readonly id: string;
  readonly createdAt: string;
  readonly actorType: AuditActorType;
  readonly actorId: string;
  readonly decision: AuditDecisionValue;
  readonly reasonCode: string;
  readonly ruleOrModelVersion: string;
  readonly shard: RegionShard;
  readonly targetDuaId: string | null;
  readonly textSha256: string;
  readonly metadataJson?: string;
}

export interface AuditEventDbRow {
  readonly id: string;
  readonly created_at: string;
  readonly actor_type: AuditActorType;
  readonly actor_id: string;
  readonly decision: AdabDecisionKind | ModerationResolution;
  readonly reason_code: string;
  readonly rule_or_model_version: string;
  readonly region_shard: RegionShard;
  readonly target_dua_id: string | null;
  readonly text_sha256: string;
  readonly metadata_json: string;
}

export interface QueryAuditEventsParams {
  readonly shard?: RegionShard;
  readonly decision?: AdabDecisionKind | ModerationResolution;
  readonly limit: number;
  readonly cursor?: DecodedKeysetCursor;
}

export async function insertAuditEvent(db: D1Database, row: InsertAuditEventRow): Promise<void> {
  await db
    .prepare(
      `INSERT INTO audit_events (
        id, created_at, actor_type, actor_id, decision,
        reason_code, rule_or_model_version, region_shard,
        target_dua_id, text_sha256, metadata_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      row.id,
      row.createdAt,
      row.actorType,
      row.actorId,
      row.decision,
      row.reasonCode,
      row.ruleOrModelVersion,
      row.shard,
      row.targetDuaId,
      row.textSha256,
      row.metadataJson ?? "{}",
    )
    .run();
}

export async function queryAuditEvents(
  db: D1Database,
  params: QueryAuditEventsParams,
): Promise<readonly AuditEventDbRow[]> {
  const decisionPlaceholders = PUBLIC_AUDIT_DECISIONS.map(() => "?").join(", ");
  const conditions: string[] = [`decision IN (${decisionPlaceholders})`];
  const bindings: unknown[] = [...PUBLIC_AUDIT_DECISIONS];

  if (params.shard !== undefined) {
    conditions.push("region_shard = ?");
    bindings.push(params.shard);
  }

  if (params.decision !== undefined) {
    conditions.push("decision = ?");
    bindings.push(params.decision);
  }

  if (params.cursor !== undefined) {
    conditions.push("(created_at < ? OR (created_at = ? AND id < ?))");
    bindings.push(params.cursor.createdAt, params.cursor.createdAt, params.cursor.id);
  }

  bindings.push(params.limit + 1);

  const sql = `
    SELECT
      id, created_at, actor_type, actor_id, decision,
      reason_code, rule_or_model_version, region_shard,
      target_dua_id, text_sha256, metadata_json
    FROM audit_events
    WHERE ${conditions.join(" AND ")}
    ORDER BY created_at DESC, id DESC
    LIMIT ?
  `;

  const result = await db
    .prepare(sql)
    .bind(...bindings)
    .all<AuditEventDbRow>();

  return result.results ?? [];
}
