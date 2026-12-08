import {
  type SubmitApprovedDuaInput,
  type SubmitDuaRecordOutput,
  type SubmitHeldDuaInput,
  submitApprovedDuaInputSchema,
  submitHeldDuaInputSchema,
} from "@final-third/rpc-types";
import { insertDuaRow } from "../db/queries.js";
import {
  assertDuaShardMatch,
  canonicalizeIsoUtc,
  parseRpcInput,
  resolveShardDb,
} from "../db/shard-db.js";
import type { DuaServiceEnv } from "../env.js";

export async function handleSubmitApprovedDua(
  env: DuaServiceEnv,
  input: SubmitApprovedDuaInput,
): Promise<SubmitDuaRecordOutput> {
  const parsed = parseRpcInput(submitApprovedDuaInputSchema, input, "submitApprovedDua");
  assertDuaShardMatch(parsed.duaId, parsed.shard);

  const createdAt = canonicalizeIsoUtc(parsed.createdAt);
  const expiresAt = canonicalizeIsoUtc(parsed.expiresAt);
  const db = resolveShardDb(env, parsed.shard);
  await insertDuaRow(db, {
    id: parsed.duaId,
    shard: parsed.shard,
    category: parsed.category,
    body: parsed.text,
    originCity: parsed.cityLabel,
    originLat: parsed.lat ?? null,
    originLon: parsed.lon ?? null,
    receiptTokenHash: parsed.receiptHash,
    status: "active",
    auditEventId: null,
    holdReasonCode: null,
    createdAt,
    expiresAt,
  });

  return {
    duaId: parsed.duaId,
    shard: parsed.shard,
    status: "approved",
    createdAt,
    expiresAt,
  };
}

export async function handleSubmitHeldDua(
  env: DuaServiceEnv,
  input: SubmitHeldDuaInput,
): Promise<SubmitDuaRecordOutput> {
  const parsed = parseRpcInput(submitHeldDuaInputSchema, input, "submitHeldDua");
  assertDuaShardMatch(parsed.duaId, parsed.shard);

  const createdAt = canonicalizeIsoUtc(parsed.createdAt);
  const expiresAt = canonicalizeIsoUtc(parsed.expiresAt);
  const db = resolveShardDb(env, parsed.shard);
  await insertDuaRow(db, {
    id: parsed.duaId,
    shard: parsed.shard,
    category: parsed.category,
    body: parsed.text,
    originCity: parsed.cityLabel,
    originLat: parsed.lat ?? null,
    originLon: parsed.lon ?? null,
    receiptTokenHash: parsed.receiptHash,
    status: "flagged_paused",
    auditEventId: parsed.auditEventId,
    holdReasonCode: parsed.reasonCode,
    createdAt,
    expiresAt,
  });

  return {
    duaId: parsed.duaId,
    shard: parsed.shard,
    status: "flagged_review",
    createdAt,
    expiresAt,
  };
}
