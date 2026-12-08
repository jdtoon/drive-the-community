import { AppError, fromShardRoutingError } from "@final-third/errors";
import {
  type AuditEvent,
  type GetTelemetrySummaryInput,
  getTelemetrySummaryInputSchema,
  type ListAuditEventsInput,
  type ListAuditEventsOutput,
  type ListReviewQueueInput,
  type ListReviewQueueOutput,
  listAuditEventsInputSchema,
  listReviewQueueInputSchema,
  type RecordModDecisionInput,
  type RecordModDecisionOutput,
  type ReviewQueueItem,
  recordModDecisionInputSchema,
  type TelemetrySummary,
} from "@final-third/rpc-types";
import { type DuaId, makeDuaId, shardFromDuaId } from "@final-third/shard-router";
import { sha256Hex } from "../crypto/hash.js";
import { insertAuditEvent, queryAuditEvents, queryTelemetryCounts24h } from "../db/audit.js";
import {
  queryModerationQueue,
  resolveModerationQueueItem,
  selectModerationQueueItem,
} from "../db/queue.js";
import {
  canonicalizeIsoUtc,
  decodeKeysetCursor,
  encodeKeysetCursor,
  epochMsToIso,
  parseRpcInput,
  resolveAuditDb,
} from "../db/validation.js";
import type { GuardianServiceEnv } from "../env.js";

const DEFAULT_PAGE_LIMIT = 25;
const MODERATOR_RULE_VERSION = "guardian-moderator-v1";
const TELEMETRY_WINDOW_MS = 86_400_000;

export interface ModerationHandlerDeps {
  readonly generateId: () => string;
}

export interface TelemetryHandlerDeps {
  readonly now: () => Date;
}

export async function handleListReviewQueue(
  env: GuardianServiceEnv,
  input: ListReviewQueueInput,
): Promise<ListReviewQueueOutput> {
  const parsed = parseRpcInput(listReviewQueueInputSchema, input, "listReviewQueue");
  const db = resolveAuditDb(env);
  const limit = parsed.limit ?? DEFAULT_PAGE_LIMIT;
  const cursor = parsed.cursor !== undefined ? decodeKeysetCursor(parsed.cursor) : undefined;

  const rows = await queryModerationQueue(db, {
    ...(parsed.shard !== undefined ? { shard: parsed.shard } : {}),
    ...(parsed.status !== undefined ? { status: parsed.status } : {}),
    limit,
    ...(cursor !== undefined ? { cursor } : {}),
  });

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;

  const items: ReviewQueueItem[] = pageRows.map((row) => {
    const resolvedDuaId: DuaId =
      row.dua_id !== null ? (row.dua_id as DuaId) : makeDuaId(row.region_shard, row.audit_event_id);

    return {
      id: row.id,
      duaId: resolvedDuaId,
      shard: row.region_shard,
      category: row.category,
      text: row.preview_text,
      triggerSource: row.trigger_source,
      reasonCode: row.reason_code,
      ruleOrModelVersion: row.rule_or_model_version,
      textSha256: row.text_sha256,
      status: row.status,
      createdAt: row.created_at,
    };
  });

  const lastItem = items[items.length - 1];
  const nextCursor =
    hasMore && lastItem !== undefined ? encodeKeysetCursor(lastItem.createdAt, lastItem.id) : null;

  return {
    items,
    nextCursor,
  };
}

export async function handleRecordModDecision(
  env: GuardianServiceEnv,
  input: RecordModDecisionInput,
  deps: ModerationHandlerDeps,
): Promise<RecordModDecisionOutput> {
  const parsed = parseRpcInput(recordModDecisionInputSchema, input, "recordModDecision");
  const shardCheck = shardFromDuaId(parsed.duaId);
  if (!shardCheck.ok) {
    throw fromShardRoutingError(shardCheck.error);
  }
  if (shardCheck.value !== parsed.shard) {
    throw AppError.shardRouting("Dua ID shard prefix does not match target shard.", {
      expectedShard: shardCheck.value,
      providedShard: parsed.shard,
    });
  }

  const decidedAt = canonicalizeIsoUtc(parsed.decidedAt);
  const db = resolveAuditDb(env);

  const existing = await selectModerationQueueItem(db, parsed.queueItemId, parsed.shard);
  if (existing === null) {
    throw AppError.notFound("Moderation queue item not found.");
  }
  if (existing.status !== "pending") {
    throw new AppError({
      code: "VALIDATION_ERROR",
      status: 409,
      humanMessage: "Moderation queue item has already been resolved.",
      details: { queueItemId: parsed.queueItemId },
    });
  }

  const moderatorHash = await sha256Hex(parsed.moderatorId);
  const changes = await resolveModerationQueueItem(db, {
    queueItemId: parsed.queueItemId,
    shard: parsed.shard,
    resolution: parsed.resolution,
    reasonNote: parsed.reasonNote,
    resolvedAt: decidedAt,
    resolvedBy: moderatorHash,
  });

  if (changes === 0) {
    throw new AppError({
      code: "VALIDATION_ERROR",
      status: 409,
      humanMessage: "Moderation queue item has already been resolved.",
      details: { queueItemId: parsed.queueItemId },
    });
  }

  const auditEventId = deps.generateId();
  await insertAuditEvent(db, {
    id: auditEventId,
    createdAt: decidedAt,
    actorType: "moderator",
    actorId: moderatorHash,
    decision: parsed.resolution,
    reasonCode: existing.reason_code,
    ruleOrModelVersion: MODERATOR_RULE_VERSION,
    shard: parsed.shard,
    targetDuaId: parsed.duaId,
    textSha256: existing.text_sha256,
    metadataJson: JSON.stringify({ queueItemId: parsed.queueItemId }),
  });

  return {
    auditEventId,
    queueItemId: parsed.queueItemId,
    duaId: parsed.duaId,
    shard: parsed.shard,
    resolution: parsed.resolution,
    recordedAt: decidedAt,
  };
}

export async function handleListAuditEvents(
  env: GuardianServiceEnv,
  input: ListAuditEventsInput,
): Promise<ListAuditEventsOutput> {
  const parsed = parseRpcInput(listAuditEventsInputSchema, input, "listAuditEvents");
  const db = resolveAuditDb(env);
  const limit = parsed.limit ?? DEFAULT_PAGE_LIMIT;
  const cursor = parsed.cursor !== undefined ? decodeKeysetCursor(parsed.cursor) : undefined;

  const rows = await queryAuditEvents(db, {
    ...(parsed.shard !== undefined ? { shard: parsed.shard } : {}),
    ...(parsed.decision !== undefined ? { decision: parsed.decision } : {}),
    limit,
    ...(cursor !== undefined ? { cursor } : {}),
  });

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;

  const items: AuditEvent[] = pageRows.map((row) => ({
    eventId: row.id,
    timestamp: row.created_at,
    actorType: row.actor_type,
    decision: row.decision,
    reasonCode: row.reason_code,
    ruleOrModelVersion: row.rule_or_model_version,
    shard: row.region_shard,
    textSha256: row.text_sha256,
  }));

  const lastItem = items[items.length - 1];
  const nextCursor =
    hasMore && lastItem !== undefined
      ? encodeKeysetCursor(lastItem.timestamp, lastItem.eventId)
      : null;

  return {
    items,
    nextCursor,
  };
}

export async function handleGetTelemetrySummary(
  env: GuardianServiceEnv,
  input: GetTelemetrySummaryInput | undefined,
  deps: TelemetryHandlerDeps,
): Promise<TelemetrySummary> {
  const parsed = parseRpcInput(getTelemetrySummaryInputSchema, input ?? {}, "getTelemetrySummary");
  const db = resolveAuditDb(env);
  const endMs = deps.now().getTime();
  const windowEndIso = epochMsToIso(endMs);
  const windowStartIso = epochMsToIso(endMs - TELEMETRY_WINDOW_MS);

  const row = await queryTelemetryCounts24h(db, windowStartIso, windowEndIso, parsed.shard);

  return {
    approved: row.approved,
    softRejected: row.soft_rejected,
    flaggedReview: row.flagged_review,
    crisisIntercept: row.crisis_intercept,
    modApprove: row.mod_approve,
    modRemove: row.mod_remove,
    modCrisisHold: row.mod_crisis_hold,
    windowStartIso,
    windowEndIso,
  };
}
