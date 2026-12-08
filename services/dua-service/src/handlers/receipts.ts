import { AppError, assertNever } from "@final-third/errors";
import {
  type DeleteByReceiptInput,
  type DeleteByReceiptOutput,
  type DuaCategory,
  deleteByReceiptInputSchema,
  type GetMyDuasInput,
  type GetMyDuasOutput,
  getMyDuasInputSchema,
  type MyDuaReceiptSummary,
} from "@final-third/rpc-types";
import { type DuaId, REGION_SHARDS, type RegionShard } from "@final-third/shard-router";
import { timingSafeEqualHex } from "../crypto/receipt.js";
import {
  type MyDuaRow,
  queryMyDuasByHashes,
  selectDuaForDelete,
  softDeleteDuaById,
} from "../db/queries.js";
import {
  assertDuaShardMatch,
  epochMsToIso,
  parseCitiesJson,
  parseRpcInput,
  resolveShardDb,
} from "../db/shard-db.js";
import type { DuaServiceEnv } from "../env.js";

export interface ReceiptsHandlerDeps {
  readonly now: () => Date;
}

function mapMyDuaStatus(row: MyDuaRow, nowIso: string): MyDuaReceiptSummary["status"] | null {
  switch (row.status) {
    case "deleted_by_sender":
      return null;
    case "removed":
      return "removed";
    case "flagged_paused":
      return row.expires_at <= nowIso ? "expired" : "flagged_review";
    case "active":
      return row.expires_at <= nowIso ? "expired" : "approved";
    default:
      return assertNever(row.status);
  }
}

export async function handleGetMyDuasByReceiptHashes(
  env: DuaServiceEnv,
  input: GetMyDuasInput,
  deps: ReceiptsHandlerDeps,
): Promise<GetMyDuasOutput> {
  const parsed = parseRpcInput(getMyDuasInputSchema, input, "getMyDuasByReceiptHashes");
  const uniqueHashes = [...new Set(parsed.receiptHashes)];
  const targetShards: readonly RegionShard[] =
    parsed.shard !== undefined ? [parsed.shard] : REGION_SHARDS;
  const nowIso = epochMsToIso(deps.now().getTime());

  const perShardRows = await Promise.all(
    targetShards.map((shard) => {
      const db = resolveShardDb(env, shard);
      return queryMyDuasByHashes(db, shard, uniqueHashes);
    }),
  );

  const items: MyDuaReceiptSummary[] = [];
  for (const rows of perShardRows) {
    for (const row of rows) {
      const status = mapMyDuaStatus(row, nowIso);
      if (status === null) {
        continue;
      }
      const citiesReached = parseCitiesJson(row.ameen_cities_json).length;
      items.push({
        duaId: row.id as DuaId,
        shard: row.region_shard as RegionShard,
        category: row.category as DuaCategory,
        text: row.body,
        cityLabel: row.origin_city,
        status,
        ameenCount: row.ameen_count,
        citiesReached,
        createdAt: row.created_at,
        expiresAt: row.expires_at,
      });
    }
  }

  items.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.duaId.localeCompare(a.duaId));

  return { items };
}

export async function handleDeleteByReceiptHash(
  env: DuaServiceEnv,
  input: DeleteByReceiptInput,
): Promise<DeleteByReceiptOutput> {
  const parsed = parseRpcInput(deleteByReceiptInputSchema, input, "deleteByReceiptHash");
  assertDuaShardMatch(parsed.duaId, parsed.shard);

  const db = resolveShardDb(env, parsed.shard);
  const row = await selectDuaForDelete(db, parsed.duaId, parsed.shard);

  if (row === null || row.status === "deleted_by_sender") {
    return {
      deleted: false,
      duaId: parsed.duaId,
      shard: parsed.shard,
    };
  }

  if (!timingSafeEqualHex(parsed.receiptHash, row.receipt_token_hash)) {
    throw AppError.invalidReceipt("Receipt verification failed.");
  }

  const deleted = await softDeleteDuaById(db, parsed.duaId, parsed.shard);

  return {
    deleted,
    duaId: parsed.duaId,
    shard: parsed.shard,
  };
}
