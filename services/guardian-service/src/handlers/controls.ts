import {
  REGION_SHARDS,
  type RegionControlState,
  type RegionControlsSnapshot,
  type RegionShard,
  type SetRegionControlInput,
  type SlowModeSeconds,
  setRegionControlInputSchema,
} from "@final-third/rpc-types";
import { sha256Hex } from "../crypto/hash.js";
import { insertAuditEvent } from "../db/audit.js";
import {
  normalizeSlowModeSeconds,
  type RegionControlDbRow,
  selectAllRegionControls,
  upsertRegionControl,
} from "../db/controls.js";
import { canonicalizeIsoUtc, parseRpcInput, resolveAuditDb } from "../db/validation.js";
import type { GuardianServiceEnv } from "../env.js";

const DEFAULT_CONTROL_UPDATED_AT = "2026-12-07T00:00:00.000Z";
const REGION_CONTROL_VERSION = "region-control-v1";

export interface ControlsHandlerDeps {
  readonly generateId: () => string;
}

function defaultRegionControl(shard: RegionShard): RegionControlState {
  return {
    shard,
    slowMode: false,
    slowModeSeconds: 0,
    paused: false,
    reasonNote: "Normal operations",
    updatedBy: "system",
    updatedAt: DEFAULT_CONTROL_UPDATED_AT,
  };
}

function mapControlRow(row: RegionControlDbRow): RegionControlState {
  const slowModeSeconds = normalizeSlowModeSeconds(row.slow_mode);
  return {
    shard: row.region_shard,
    slowMode: slowModeSeconds > 0,
    slowModeSeconds,
    paused: row.paused === 1,
    reasonNote: row.reason_note,
    updatedBy: row.updated_by,
    updatedAt: row.updated_at,
  };
}

export async function handleGetRegionControls(
  env: GuardianServiceEnv,
): Promise<RegionControlsSnapshot> {
  const db = resolveAuditDb(env);
  const rows = await selectAllRegionControls(db);
  const byShard = new Map<RegionShard, RegionControlState>();

  for (const row of rows) {
    byShard.set(row.region_shard, mapControlRow(row));
  }

  for (const shard of REGION_SHARDS) {
    if (!byShard.has(shard)) {
      byShard.set(shard, defaultRegionControl(shard));
    }
  }

  return {
    controls: {
      emea: byShard.get("emea") ?? defaultRegionControl("emea"),
      apac: byShard.get("apac") ?? defaultRegionControl("apac"),
      americas: byShard.get("americas") ?? defaultRegionControl("americas"),
    },
  };
}

export async function handleSetRegionControl(
  env: GuardianServiceEnv,
  input: SetRegionControlInput,
  deps: ControlsHandlerDeps,
): Promise<RegionControlState> {
  const parsed = parseRpcInput(setRegionControlInputSchema, input, "setRegionControl");
  const updatedAt = canonicalizeIsoUtc(parsed.updatedAt);
  const db = resolveAuditDb(env);
  const moderatorHash = await sha256Hex(parsed.moderatorId);

  const slowModeSeconds: SlowModeSeconds =
    parsed.slowModeSeconds !== undefined ? parsed.slowModeSeconds : parsed.slowMode ? 30 : 0;
  const slowMode = slowModeSeconds > 0;

  await upsertRegionControl(db, {
    shard: parsed.shard,
    slowModeSeconds,
    paused: parsed.paused,
    reasonNote: parsed.reasonNote,
    updatedAt,
    updatedBy: moderatorHash,
  });

  const controlHash = await sha256Hex(
    JSON.stringify({
      shard: parsed.shard,
      slowMode,
      slowModeSeconds,
      paused: parsed.paused,
      reasonNote: parsed.reasonNote,
      updatedAt,
    }),
  );

  const reasonCode = parsed.paused
    ? "REGION_PAUSED"
    : slowMode
      ? "REGION_SLOW_MODE"
      : "REGION_NORMAL";

  await insertAuditEvent(db, {
    id: deps.generateId(),
    createdAt: updatedAt,
    actorType: "moderator",
    actorId: moderatorHash,
    decision: "control_change",
    reasonCode,
    ruleOrModelVersion: REGION_CONTROL_VERSION,
    shard: parsed.shard,
    targetDuaId: null,
    textSha256: controlHash,
    metadataJson: JSON.stringify({
      slowMode,
      slowModeSeconds,
      paused: parsed.paused,
    }),
  });

  return {
    shard: parsed.shard,
    slowMode,
    slowModeSeconds,
    paused: parsed.paused,
    reasonNote: parsed.reasonNote,
    updatedBy: moderatorHash,
    updatedAt,
  };
}
