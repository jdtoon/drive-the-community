export type RegionShard = "emea" | "apac" | "americas";

export const REGION_SHARDS: readonly RegionShard[] = ["emea", "apac", "americas"] as const;

export type DuaIdPrefix = "emea" | "apac" | "amer";

export type DuaId = `${DuaIdPrefix}_${string}`;

export interface ShardRoutingError {
  readonly code: "SHARD_ROUTING_ERROR";
  readonly status: 400;
  readonly message: string;
  readonly details?: Readonly<Record<string, unknown>>;
}

export type Result<T, E> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };
