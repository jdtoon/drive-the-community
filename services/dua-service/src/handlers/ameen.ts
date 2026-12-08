import { AppError } from "@final-third/errors";
import {
  type RecordAmeenInput,
  type RecordAmeenOutput,
  recordAmeenInputSchema,
} from "@final-third/rpc-types";
import { incrementAmeenCount, insertAmeenReceipt, selectDuaForAmeen } from "../db/queries.js";
import {
  assertDuaShardMatch,
  canonicalizeIsoUtc,
  parseRpcInput,
  resolveShardDb,
} from "../db/shard-db.js";
import type { DuaServiceEnv } from "../env.js";

const DEFAULT_WATCHER_CITY = "Somewhere on Earth";

export async function handleRecordAmeen(
  env: DuaServiceEnv,
  input: RecordAmeenInput,
): Promise<RecordAmeenOutput> {
  const parsed = parseRpcInput(recordAmeenInputSchema, input, "recordAmeen");
  assertDuaShardMatch(parsed.duaId, parsed.shard);

  const createdAt = canonicalizeIsoUtc(parsed.createdAt);
  const db = resolveShardDb(env, parsed.shard);
  const row = await selectDuaForAmeen(db, parsed.duaId, parsed.shard);

  if (row === null || row.status !== "active" || row.expires_at <= createdAt) {
    throw AppError.notFound("Dua is no longer active in the Night Watch.");
  }

  const trimmedWatcherCity = parsed.watcherCityLabel?.trim();
  const cityOrNull =
    trimmedWatcherCity !== undefined && trimmedWatcherCity.length > 0 ? trimmedWatcherCity : null;
  const watcherCityForReceipt = cityOrNull ?? DEFAULT_WATCHER_CITY;

  const inserted = await insertAmeenReceipt(
    db,
    parsed.duaId,
    parsed.deviceSessionHash,
    watcherCityForReceipt,
    createdAt,
  );

  const coordFields = {
    ...(typeof row.origin_lat === "number" ? { duaLat: row.origin_lat } : {}),
    ...(typeof row.origin_lon === "number" ? { duaLon: row.origin_lon } : {}),
  };

  if (!inserted) {
    const latestRow = (await selectDuaForAmeen(db, parsed.duaId, parsed.shard)) ?? row;
    return {
      duaId: parsed.duaId,
      shard: parsed.shard,
      ameenCount: latestRow.ameen_count,
      alreadyRecorded: true,
      duaCityLabel: latestRow.origin_city,
      ...coordFields,
    };
  }

  const updatedCount = await incrementAmeenCount(db, parsed.duaId, parsed.shard, cityOrNull);

  return {
    duaId: parsed.duaId,
    shard: parsed.shard,
    ameenCount: updatedCount ?? row.ameen_count + 1,
    alreadyRecorded: false,
    duaCityLabel: row.origin_city,
    ...coordFields,
  };
}
