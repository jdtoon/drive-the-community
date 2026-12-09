import {
  type FlagReason,
  flagDuaOutputSchema,
  listNightWatchFeedOutputSchema,
  type NightWatchCard,
  type RegionShard,
  recordAmeenOutputSchema,
} from "@final-third/rpc-types";
import { isPreviewDuaId } from "./preview-mode.js";

/** Maps a coarse longitude to its regional shard (mirrors @final-third/shard-router). */
export function shardForLon(lon: number): RegionShard {
  if (lon >= -30 && lon < 60) return "emea";
  if (lon >= 60 && lon <= 180) return "apac";
  return "americas";
}

export const AMEEN_WHISPER_EN = "And for you the same.";
export const AMEEN_WHISPER_AR = "وَلَكَ بِمِثْلٍ";

export interface FlagReasonOption {
  readonly value: FlagReason;
  readonly label: string;
  readonly detail: string;
}

export const FLAG_REASON_OPTIONS: readonly FlagReasonOption[] = [
  {
    value: "personal_info",
    label: "Personal contact info",
    detail: "Phone number, email, address, or identifying detail.",
  },
  {
    value: "spam",
    label: "Spam or promotion",
    detail: "Commercial ask, fundraising link, or repeated flooding.",
  },
  {
    value: "inappropriate",
    label: "Disrespectful or off-topic",
    detail: "Harsh language or content outside sincere dua.",
  },
];

export type WatchFeedOutcome =
  | {
      readonly kind: "ok";
      readonly items: readonly NightWatchCard[];
      readonly nextCursor: string | null;
      readonly shard: RegionShard;
    }
  | { readonly kind: "error"; readonly message: string };

export type AmeenOutcome =
  | {
      readonly kind: "ok";
      readonly ameenCount: number;
      readonly alreadyRecorded: boolean;
    }
  | { readonly kind: "error"; readonly message: string };

export type FlagOutcome =
  | { readonly kind: "ok"; readonly autoHeld: boolean }
  | { readonly kind: "error"; readonly message: string };

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** Formats a calm relative age label from an ISO timestamp and injected clock. */
export function formatRelativeAge(createdAtIso: string, now: Date): string {
  const createdMs = Date.parse(createdAtIso);
  if (Number.isNaN(createdMs)) return "Just now";
  const diffMin = Math.max(0, Math.floor((now.getTime() - createdMs) / 60_000));
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

export async function fetchWatchDeck(
  fetchFn: FetchLike,
  shard: RegionShard,
  excludeIds: readonly string[] = [],
  limit = 20,
): Promise<WatchFeedOutcome> {
  const params = new URLSearchParams({ shard, limit: String(limit) });
  if (excludeIds.length > 0) {
    params.set("excludeIds", excludeIds.slice(0, 50).join(","));
  }
  let response: Response;
  try {
    response = await fetchFn(`/api/watch?${params.toString()}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      referrerPolicy: "no-referrer",
    });
  } catch {
    return {
      kind: "error",
      message: "Could not reach the Night Watch right now. Check your connection and try again.",
    };
  }
  if (!response.ok) {
    return {
      kind: "error",
      message: "The Night Watch is momentarily quiet. Please try again in a moment.",
    };
  }
  let json: unknown;
  try {
    json = await response.json();
  } catch {
    return { kind: "error", message: "Received an unexpected response from the Night Watch." };
  }
  const parsed = listNightWatchFeedOutputSchema.safeParse(json);
  if (!parsed.success) {
    return { kind: "error", message: "Could not read the Night Watch cards right now." };
  }
  return {
    kind: "ok",
    items: parsed.data.items,
    nextCursor: parsed.data.nextCursor,
    shard: parsed.data.shard,
  };
}

export async function sendAmeen(
  fetchFn: FetchLike,
  duaId: string,
  deviceSessionId: string,
  watcher?: { readonly cityLabel: string; readonly lat: number; readonly lon: number },
): Promise<AmeenOutcome> {
  if (isPreviewDuaId(duaId)) {
    return { kind: "error", message: "Preview sample duas never write to live shards." };
  }
  let response: Response;
  try {
    response = await fetchFn(`/api/duas/${encodeURIComponent(duaId)}/ameen`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-Device-Session": deviceSessionId,
      },
      body: JSON.stringify(
        watcher !== undefined
          ? {
              watcherCityLabel: watcher.cityLabel,
              watcherLat: watcher.lat,
              watcherLon: watcher.lon,
            }
          : {},
      ),
      cache: "no-store",
      referrerPolicy: "no-referrer",
    });
  } catch {
    return { kind: "error", message: "Could not send Ameen right now. Please try again." };
  }
  if (!response.ok) {
    return {
      kind: "error",
      message:
        response.status === 429
          ? "Please pause a moment before sending another Ameen."
          : "Could not record Ameen right now. Please try again.",
    };
  }
  let json: unknown;
  try {
    json = await response.json();
  } catch {
    return { kind: "error", message: "Unexpected response while recording Ameen." };
  }
  const parsed = recordAmeenOutputSchema.safeParse(json);
  if (!parsed.success) {
    return { kind: "error", message: "Could not confirm Ameen count." };
  }
  return {
    kind: "ok",
    ameenCount: parsed.data.ameenCount,
    alreadyRecorded: parsed.data.alreadyRecorded,
  };
}

export async function sendFlag(
  fetchFn: FetchLike,
  duaId: string,
  reason: FlagReason,
): Promise<FlagOutcome> {
  if (isPreviewDuaId(duaId)) {
    return { kind: "error", message: "Preview sample duas never write to live shards." };
  }
  let response: Response;
  try {
    response = await fetchFn(`/api/duas/${encodeURIComponent(duaId)}/flag`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ reason }),
      cache: "no-store",
      referrerPolicy: "no-referrer",
    });
  } catch {
    return { kind: "error", message: "Could not submit your report right now. Please try again." };
  }
  if (!response.ok) {
    return { kind: "error", message: "Could not submit your report right now." };
  }
  let json: unknown;
  try {
    json = await response.json();
  } catch {
    return { kind: "error", message: "Unexpected response while submitting report." };
  }
  const parsed = flagDuaOutputSchema.safeParse(json);
  if (!parsed.success) {
    return { kind: "error", message: "Could not confirm report submission." };
  }
  return { kind: "ok", autoHeld: parsed.data.autoHeld };
}
