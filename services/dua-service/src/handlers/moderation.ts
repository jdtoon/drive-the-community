import { AppError, assertNever } from "@final-third/errors";
import {
  type FlagDuaInput,
  type FlagDuaOutput,
  flagDuaInputSchema,
  type ResolveModerationItemInput,
  type ResolveModerationItemOutput,
  resolveModerationItemInputSchema,
} from "@final-third/rpc-types";
import {
  approveModerationByAuditEvent,
  approveModerationById,
  countDuaFlags,
  holdDuaForFlags,
  insertDuaFlag,
  removeModerationByAuditEvent,
  removeModerationById,
  selectDuaStatus,
} from "../db/queries.js";
import {
  assertDuaShardMatch,
  canonicalizeIsoUtc,
  parseRpcInput,
  resolveShardDb,
} from "../db/shard-db.js";
import type { DuaServiceEnv } from "../env.js";

const AUTO_HOLD_THRESHOLD = 3;

export async function handleFlagDua(
  env: DuaServiceEnv,
  input: FlagDuaInput,
): Promise<FlagDuaOutput> {
  const parsed = parseRpcInput(flagDuaInputSchema, input, "flagDua");
  assertDuaShardMatch(parsed.duaId, parsed.shard);

  const db = resolveShardDb(env, parsed.shard);
  const statusRow = await selectDuaStatus(db, parsed.duaId, parsed.shard);
  if (statusRow === null || statusRow.status !== "active") {
    throw AppError.notFound("Dua is not active in the Night Watch.");
  }

  const createdAt = canonicalizeIsoUtc(parsed.createdAt);
  const flagged = await insertDuaFlag(
    db,
    parsed.duaId,
    parsed.reporterSessionHash,
    parsed.reason,
    createdAt,
  );
  const flagCount = await countDuaFlags(db, parsed.duaId);

  let autoHeld = false;
  if (flagCount >= AUTO_HOLD_THRESHOLD) {
    await holdDuaForFlags(db, parsed.duaId, parsed.shard);
    autoHeld = true;
  }

  return {
    flagged,
    duaId: parsed.duaId,
    shard: parsed.shard,
    flagCount,
    autoHeld,
  };
}

function extractAuditEventIdFromDuaId(duaId: string): string | null {
  const separatorIdx = duaId.indexOf("_");
  if (separatorIdx === -1) {
    return null;
  }
  const suffix = duaId.slice(separatorIdx + 1);
  return suffix.length > 0 ? suffix : null;
}

export async function handleResolveModerationItem(
  env: DuaServiceEnv,
  input: ResolveModerationItemInput,
): Promise<ResolveModerationItemOutput> {
  const parsed = parseRpcInput(resolveModerationItemInputSchema, input, "resolveModerationItem");
  assertDuaShardMatch(parsed.duaId, parsed.shard);

  const db = resolveShardDb(env, parsed.shard);
  const auditEventId = extractAuditEventIdFromDuaId(parsed.duaId);
  let changes = 0;

  switch (parsed.resolution) {
    case "approve": {
      changes = await approveModerationById(db, parsed.duaId, parsed.shard);
      if (changes === 0 && auditEventId !== null) {
        changes = await approveModerationByAuditEvent(db, auditEventId, parsed.shard);
      }
      break;
    }
    case "remove":
    case "confirm_crisis_hold": {
      changes = await removeModerationById(db, parsed.duaId, parsed.shard);
      if (changes === 0 && auditEventId !== null) {
        changes = await removeModerationByAuditEvent(db, auditEventId, parsed.shard);
      }
      break;
    }
    default:
      return assertNever(parsed.resolution);
  }

  return {
    duaId: parsed.duaId,
    shard: parsed.shard,
    resolution: parsed.resolution,
    resolved: changes > 0,
  };
}
