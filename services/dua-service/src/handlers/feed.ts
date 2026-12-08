import {
  type DuaCategory,
  type ListNightWatchFeedInput,
  type ListNightWatchFeedOutput,
  listNightWatchFeedInputSchema,
  type NightWatchCard,
} from "@final-third/rpc-types";
import type { DuaId, RegionShard } from "@final-third/shard-router";
import { queryNightWatchFeed } from "../db/queries.js";
import {
  decodeFeedCursor,
  encodeFeedCursor,
  epochMsToIso,
  parseRpcInput,
  resolveShardDb,
} from "../db/shard-db.js";
import type { DuaServiceEnv } from "../env.js";

const DEFAULT_FEED_LIMIT = 20;

export interface FeedHandlerDeps {
  readonly now: () => Date;
}

export async function handleListNightWatchFeed(
  env: DuaServiceEnv,
  input: ListNightWatchFeedInput,
  deps: FeedHandlerDeps,
): Promise<ListNightWatchFeedOutput> {
  const parsed = parseRpcInput(listNightWatchFeedInputSchema, input, "listNightWatchFeed");
  const db = resolveShardDb(env, parsed.shard);
  const limit = parsed.limit ?? DEFAULT_FEED_LIMIT;
  const decodedCursor =
    parsed.cursor !== undefined ? decodeFeedCursor(parsed.cursor, parsed.shard) : undefined;
  const nowIso = epochMsToIso(deps.now().getTime());

  const rows = await queryNightWatchFeed(db, {
    shard: parsed.shard,
    nowIso,
    limit,
    ...(parsed.category !== undefined ? { category: parsed.category } : {}),
    ...(parsed.excludeIds !== undefined && parsed.excludeIds.length > 0
      ? { excludeIds: parsed.excludeIds }
      : {}),
    ...(decodedCursor !== undefined ? { cursor: decodedCursor } : {}),
  });

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;

  const items: NightWatchCard[] = pageRows.map((row) => ({
    duaId: row.id as DuaId,
    shard: row.region_shard as RegionShard,
    category: row.category as DuaCategory,
    text: row.body,
    cityLabel: row.origin_city,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    ameenCount: row.ameen_count,
  }));

  const lastItem = items[items.length - 1];
  const nextCursor =
    hasMore && lastItem !== undefined ? encodeFeedCursor(lastItem.createdAt, lastItem.duaId) : null;

  return {
    items,
    nextCursor,
    shard: parsed.shard,
  };
}
