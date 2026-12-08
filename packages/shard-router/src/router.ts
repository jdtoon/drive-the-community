import type { DuaId, DuaIdPrefix, RegionShard, Result, ShardRoutingError } from "./types.js";

const DUA_ID_SUFFIX_RE = /^[0-9A-Za-z][0-9A-Za-z-]{5,63}$/;
const MAX_DUA_ID_LENGTH = 80;
const EMEA_MIN_LON = -30;
const APAC_MIN_LON = 60;

export function assertNever(value: never): never {
  throw new Error(`Unexpected value: ${String(value)}`);
}

export function normalizeLongitude(lon: number): number {
  if (!Number.isFinite(lon)) {
    throw new RangeError(`Invalid longitude: expected finite number, got ${String(lon)}`);
  }
  if (lon >= -180 && lon <= 180) {
    return lon === 0 ? 0 : lon;
  }
  const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
  if (wrapped === 0) {
    return 0;
  }
  if (wrapped === -180 && lon > 0 && Math.round(lon / 180) % 2 !== 0) {
    return 180;
  }
  return wrapped;
}

export function shardForLongitude(lon: number): RegionShard {
  const normalized = normalizeLongitude(lon);
  if (normalized < EMEA_MIN_LON) {
    return "americas";
  }
  if (normalized < APAC_MIN_LON) {
    return "emea";
  }
  return "apac";
}

export function prefixForShard(shard: RegionShard): DuaIdPrefix {
  switch (shard) {
    case "emea":
      return "emea";
    case "apac":
      return "apac";
    case "americas":
      return "amer";
    default:
      return assertNever(shard);
  }
}

export function makeDuaId(shard: RegionShard, ulid: string): DuaId {
  if (typeof ulid !== "string" || !DUA_ID_SUFFIX_RE.test(ulid)) {
    throw new RangeError(
      "Invalid dua ID suffix: must match /^[0-9A-Za-z][0-9A-Za-z-]{5,63}$/ with no whitespace or underscores",
    );
  }
  return `${prefixForShard(shard)}_${ulid}`;
}

function routingError(
  message: string,
  details?: Readonly<Record<string, unknown>>,
): Result<RegionShard, ShardRoutingError> {
  return {
    ok: false,
    error: {
      code: "SHARD_ROUTING_ERROR",
      status: 400,
      message,
      ...(details !== undefined ? { details } : {}),
    },
  };
}

export function shardFromDuaId(id: string): Result<RegionShard, ShardRoutingError> {
  if (typeof id !== "string" || id.length === 0 || id.length > MAX_DUA_ID_LENGTH) {
    return routingError("Invalid dua ID: expected non-empty string up to 80 characters", {
      reason: "invalid_length",
    });
  }

  const separatorIdx = id.indexOf("_");
  if (separatorIdx <= 0) {
    return routingError("Invalid dua ID: missing shard prefix separator", {
      reason: "missing_separator",
    });
  }

  if (id.indexOf("_", separatorIdx + 1) !== -1) {
    return routingError("Invalid dua ID: unexpected extra underscore separator", {
      reason: "extra_separator",
    });
  }

  const prefix = id.slice(0, separatorIdx);
  const suffix = id.slice(separatorIdx + 1);

  if (!DUA_ID_SUFFIX_RE.test(suffix)) {
    return routingError("Invalid dua ID: malformed suffix", {
      reason: "invalid_suffix",
    });
  }

  switch (prefix) {
    case "emea":
      return { ok: true, value: "emea" };
    case "apac":
      return { ok: true, value: "apac" };
    case "amer":
      return { ok: true, value: "americas" };
    default:
      return routingError(`Invalid dua ID: unknown shard prefix "${prefix}"`, {
        reason: "unknown_prefix",
        prefix,
      });
  }
}

export function resolveShardBinding<T>(
  bindings: Readonly<Record<RegionShard, T>>,
  shard: RegionShard,
): T;
export function resolveShardBinding<
  TMap extends Readonly<Record<RegionShard, unknown>>,
  S extends RegionShard = RegionShard,
>(bindings: TMap, shard: S): NonNullable<TMap[S]>;
export function resolveShardBinding(
  bindings: Readonly<Record<RegionShard, unknown>>,
  shard: RegionShard,
): unknown {
  let binding: unknown;
  switch (shard) {
    case "emea":
      binding = bindings.emea;
      break;
    case "apac":
      binding = bindings.apac;
      break;
    case "americas":
      binding = bindings.americas;
      break;
    default:
      return assertNever(shard);
  }
  if (binding === undefined || binding === null) {
    throw new Error(`Missing shard binding for "${shard}"`);
  }
  return binding;
}
