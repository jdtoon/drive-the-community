import type { RegionShard } from "@final-third/rpc-types";

export interface RegionControlDbRow {
  readonly region_shard: RegionShard;
  readonly slow_mode: number;
  readonly paused: number;
  readonly reason_note: string;
  readonly updated_at: string;
  readonly updated_by: string;
}

export interface UpsertRegionControlParams {
  readonly shard: RegionShard;
  readonly slowMode: boolean;
  readonly paused: boolean;
  readonly reasonNote: string;
  readonly updatedAt: string;
  readonly updatedBy: string;
}

export async function selectRegionControl(
  db: D1Database,
  shard: RegionShard,
): Promise<RegionControlDbRow | null> {
  return db
    .prepare(
      `SELECT region_shard, slow_mode, paused, reason_note, updated_at, updated_by
       FROM region_controls
       WHERE region_shard = ?`,
    )
    .bind(shard)
    .first<RegionControlDbRow>();
}

export async function selectAllRegionControls(
  db: D1Database,
): Promise<readonly RegionControlDbRow[]> {
  const result = await db
    .prepare(
      `SELECT region_shard, slow_mode, paused, reason_note, updated_at, updated_by
       FROM region_controls`,
    )
    .all<RegionControlDbRow>();
  return result.results ?? [];
}

export async function upsertRegionControl(
  db: D1Database,
  params: UpsertRegionControlParams,
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO region_controls (
        region_shard, slow_mode, paused, reason_note, updated_at, updated_by
      ) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(region_shard) DO UPDATE SET
        slow_mode = excluded.slow_mode,
        paused = excluded.paused,
        reason_note = excluded.reason_note,
        updated_at = excluded.updated_at,
        updated_by = excluded.updated_by`,
    )
    .bind(
      params.shard,
      params.slowMode ? 1 : 0,
      params.paused ? 1 : 0,
      params.reasonNote,
      params.updatedAt,
      params.updatedBy,
    )
    .run();
}
