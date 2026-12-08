import { AppError, err, ok, type Result } from "@final-third/errors";
import {
  type ActiveCityBeacon,
  broadcastAmeenArcInputSchema,
  broadcastDuaArcInputSchema,
  cityLabelSchema,
  type GlobePresenceSnapshot,
  type GlobeRecentArc,
  globeRecentArcSchema,
  isoDatetimeSchema,
  latSchema,
  lonSchema,
  REGION_SHARDS,
  type RegionShard,
  regionShardSchema,
} from "@final-third/rpc-types";
import { CURATED_WORLD_CITIES } from "@final-third/solar-math";
import { z } from "zod";

export const MAX_RECENT_ARCS = 12;
export const MAX_WS_FRAME_BYTES = 2048;

export interface CoarsePoint {
  readonly cityLabel: string;
  readonly lat: number;
  readonly lon: number;
}

export const SHARD_ANCHOR_COORDS: Readonly<Record<RegionShard, CoarsePoint>> = {
  emea: { cityLabel: "Makkah", lat: 21.4225, lon: 39.8262 },
  apac: { cityLabel: "Jakarta", lat: -6.2088, lon: 106.8456 },
  americas: { cityLabel: "New York", lat: 40.7128, lon: -74.006 },
};

const PEER_FALLBACK_CITIES: Readonly<
  Record<RegionShard, { readonly primary: CoarsePoint; readonly alternate: CoarsePoint }>
> = {
  emea: {
    primary: { cityLabel: "Cairo", lat: 30.0444, lon: 31.2357 },
    alternate: { cityLabel: "Makkah", lat: 21.4225, lon: 39.8262 },
  },
  apac: {
    primary: { cityLabel: "Kuala Lumpur", lat: 3.139, lon: 101.6869 },
    alternate: { cityLabel: "Jakarta", lat: -6.2088, lon: 106.8456 },
  },
  americas: {
    primary: { cityLabel: "Detroit", lat: 42.3314, lon: -83.0458 },
    alternate: { cityLabel: "New York", lat: 40.7128, lon: -74.006 },
  },
};

export const socketPresenceAttachmentSchema = z.object({
  cityLabel: cityLabelSchema,
  lat: latSchema,
  lon: lonSchema,
  shard: regionShardSchema,
  joinedAt: isoDatetimeSchema,
});
export type SocketPresenceAttachment = z.infer<typeof socketPresenceAttachmentSchema>;

export const wsClientMessageSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("ping") }),
  z.object({
    kind: z.literal("presence"),
    cityLabel: cityLabelSchema.optional(),
    lat: latSchema.optional(),
    lon: lonSchema.optional(),
  }),
]);
export type WsClientMessage = z.infer<typeof wsClientMessageSchema>;

const utf8Encoder = new TextEncoder();
const utf8Decoder = new TextDecoder();

function coordsMatch(aLat: number, aLon: number, bLat: number, bLon: number): boolean {
  return Math.abs(aLat - bLat) < 0.001 && Math.abs(aLon - bLon) < 0.001;
}

function findCuratedCity(cityLabel: string): CoarsePoint | null {
  const normalized = cityLabel.trim().toLowerCase();
  if (normalized.length === 0) return null;
  const match = CURATED_WORLD_CITIES.find(
    (city) => city.name.toLowerCase() === normalized || city.id.toLowerCase() === normalized,
  );
  if (match === undefined) return null;
  return { cityLabel: match.name, lat: match.lat, lon: match.lon };
}

function pickDistinctPeerCity(shard: RegionShard, otherLat: number, otherLon: number): CoarsePoint {
  const pair = PEER_FALLBACK_CITIES[shard];
  if (!coordsMatch(pair.primary.lat, pair.primary.lon, otherLat, otherLon)) {
    return pair.primary;
  }
  return pair.alternate;
}

export function resolveCityCoordinates(
  cityLabel: string | undefined,
  lat: number | undefined,
  lon: number | undefined,
  fallbackShard: RegionShard,
): CoarsePoint {
  const anchor = SHARD_ANCHOR_COORDS[fallbackShard];
  const parsedLabel = cityLabel !== undefined ? cityLabelSchema.safeParse(cityLabel) : null;
  const cleanLabel = parsedLabel?.success ? parsedLabel.data : undefined;

  const parsedLat = lat !== undefined ? latSchema.safeParse(lat) : null;
  const parsedLon = lon !== undefined ? lonSchema.safeParse(lon) : null;

  if (parsedLat?.success && parsedLon?.success) {
    return {
      cityLabel: cleanLabel ?? anchor.cityLabel,
      lat: parsedLat.data,
      lon: parsedLon.data,
    };
  }

  if (cleanLabel !== undefined) {
    const curated = findCuratedCity(cleanLabel);
    if (curated !== null) {
      return curated;
    }
    return {
      cityLabel: cleanLabel,
      lat: anchor.lat,
      lon: anchor.lon,
    };
  }

  return anchor;
}

export function resolveDuaArc(rawInput: unknown): GlobeRecentArc {
  const parsed = broadcastDuaArcInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw AppError.validation("Invalid broadcastDuaArc input.", {
      issues: parsed.error.issues.map((issue) => issue.message),
    });
  }
  const input = parsed.data;
  const from = resolveCityCoordinates(
    input.originCityLabel,
    input.originLat,
    input.originLon,
    input.shard,
  );
  let to = resolveCityCoordinates(
    input.targetCityLabel,
    input.targetLat,
    input.targetLon,
    input.targetShard,
  );

  if (coordsMatch(from.lat, from.lon, to.lat, to.lon)) {
    to = pickDistinctPeerCity(input.targetShard, from.lat, from.lon);
  }

  return globeRecentArcSchema.parse({
    type: "dua",
    fromCity: from.cityLabel,
    fromLat: from.lat,
    fromLon: from.lon,
    toCity: to.cityLabel,
    toLat: to.lat,
    toLon: to.lon,
    ts: input.timestamp,
  });
}

export function resolveAmeenArc(rawInput: unknown): GlobeRecentArc {
  const parsed = broadcastAmeenArcInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw AppError.validation("Invalid broadcastAmeenArc input.", {
      issues: parsed.error.issues.map((issue) => issue.message),
    });
  }
  const input = parsed.data;
  const to = resolveCityCoordinates(input.toCityLabel, input.toLat, input.toLon, input.shard);
  let from = resolveCityCoordinates(input.fromCityLabel, input.fromLat, input.fromLon, input.shard);

  if (coordsMatch(from.lat, from.lon, to.lat, to.lon)) {
    from = pickDistinctPeerCity(input.shard, to.lat, to.lon);
  }

  return globeRecentArcSchema.parse({
    type: "ameen",
    fromCity: from.cityLabel,
    fromLat: from.lat,
    fromLon: from.lon,
    toCity: to.cityLabel,
    toLat: to.lat,
    toLon: to.lon,
    ts: input.timestamp,
  });
}

export function parseShardFromUrl(url: URL): Result<RegionShard, AppError> {
  const rawShard = url.searchParams.get("shard");
  const rawRegion = url.searchParams.get("region");
  const hasShard = rawShard !== null && rawShard.trim().length > 0;
  const candidate = hasShard ? rawShard : rawRegion;

  const parsed = regionShardSchema.safeParse(candidate);
  if (!parsed.success) {
    return err(
      AppError.shardRouting("Invalid or missing shard query parameter.", {
        expected: [...REGION_SHARDS],
      }),
    );
  }
  return ok(parsed.data);
}

export function parseWsConnectionAttachment(
  url: URL,
  shard: RegionShard,
  joinedAt: string,
): SocketPresenceAttachment {
  const rawCity = url.searchParams.get("cityLabel") ?? url.searchParams.get("city");
  const rawLat = url.searchParams.get("lat");
  const rawLon = url.searchParams.get("lon");

  const parsedLat =
    rawLat !== null && rawLat.trim().length > 0 ? latSchema.safeParse(Number(rawLat)) : null;
  const parsedLon =
    rawLon !== null && rawLon.trim().length > 0 ? lonSchema.safeParse(Number(rawLon)) : null;

  const resolved = resolveCityCoordinates(
    rawCity ?? undefined,
    parsedLat?.success ? parsedLat.data : undefined,
    parsedLon?.success ? parsedLon.data : undefined,
    shard,
  );

  return socketPresenceAttachmentSchema.parse({
    cityLabel: resolved.cityLabel,
    lat: resolved.lat,
    lon: resolved.lon,
    shard,
    joinedAt,
  });
}

export function parseSocketAttachment(raw: unknown): SocketPresenceAttachment | null {
  const parsed = socketPresenceAttachmentSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export function parseWsClientMessage(raw: string | ArrayBuffer): WsClientMessage | null {
  let text: string;
  if (typeof raw === "string") {
    if (utf8Encoder.encode(raw).byteLength > MAX_WS_FRAME_BYTES) {
      return null;
    }
    text = raw;
  } else {
    if (raw.byteLength > MAX_WS_FRAME_BYTES) {
      return null;
    }
    text = utf8Decoder.decode(raw);
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(text);
  } catch {
    return null;
  }

  const parsed = wsClientMessageSchema.safeParse(parsedJson);
  return parsed.success ? parsed.data : null;
}

export function applyPresenceUpdate(
  current: SocketPresenceAttachment,
  update: Extract<WsClientMessage, { kind: "presence" }>,
): SocketPresenceAttachment {
  const resolved = resolveCityCoordinates(
    update.cityLabel ?? current.cityLabel,
    update.lat,
    update.lon,
    current.shard,
  );
  return {
    cityLabel: resolved.cityLabel,
    lat: resolved.lat,
    lon: resolved.lon,
    shard: current.shard,
    joinedAt: current.joinedAt,
  };
}

export function buildPresenceSnapshot(params: {
  readonly attachments: readonly SocketPresenceAttachment[];
  readonly recentArcs: readonly GlobeRecentArc[];
  readonly updatedAt: string;
}): GlobePresenceSnapshot {
  const grouped = new Map<string, ActiveCityBeacon>();
  for (const attachment of params.attachments) {
    const key = `${attachment.shard}:${attachment.cityLabel.toLowerCase()}`;
    const existing = grouped.get(key);
    if (existing !== undefined) {
      grouped.set(key, {
        ...existing,
        activeCount: existing.activeCount + 1,
      });
    } else {
      grouped.set(key, {
        cityLabel: attachment.cityLabel,
        shard: attachment.shard,
        lat: attachment.lat,
        lon: attachment.lon,
        activeCount: 1,
      });
    }
  }

  const beacons = Array.from(grouped.values()).sort(
    (a, b) => b.activeCount - a.activeCount || a.cityLabel.localeCompare(b.cityLabel),
  );
  const recentArcs = params.recentArcs.slice(0, MAX_RECENT_ARCS);

  return {
    totalLightsAwake: params.attachments.length,
    activeCitiesCount: beacons.length,
    beacons,
    recentArcsCount: recentArcs.length,
    recentArcs,
    updatedAt: params.updatedAt,
  };
}

export function mergeRegionalSnapshots(
  snapshots: readonly GlobePresenceSnapshot[],
  updatedAt: string,
): GlobePresenceSnapshot {
  const beaconMap = new Map<string, ActiveCityBeacon>();
  let totalLightsAwake = 0;
  const arcMap = new Map<string, GlobeRecentArc>();

  for (const snapshot of snapshots) {
    totalLightsAwake += snapshot.totalLightsAwake;
    for (const beacon of snapshot.beacons) {
      const key = `${beacon.shard}:${beacon.cityLabel.toLowerCase()}`;
      const existing = beaconMap.get(key);
      if (existing !== undefined) {
        beaconMap.set(key, {
          ...existing,
          activeCount: existing.activeCount + beacon.activeCount,
        });
      } else {
        beaconMap.set(key, beacon);
      }
    }

    for (const arc of snapshot.recentArcs ?? []) {
      const arcKey = `${arc.type}|${arc.fromCity}|${arc.toCity}|${arc.ts}`;
      if (!arcMap.has(arcKey)) {
        arcMap.set(arcKey, arc);
      }
    }
  }

  const beacons = Array.from(beaconMap.values()).sort(
    (a, b) => b.activeCount - a.activeCount || a.cityLabel.localeCompare(b.cityLabel),
  );
  const recentArcs = Array.from(arcMap.values())
    .sort((a, b) => b.ts.localeCompare(a.ts))
    .slice(0, MAX_RECENT_ARCS);

  return {
    totalLightsAwake,
    activeCitiesCount: beacons.length,
    beacons,
    recentArcsCount: recentArcs.length,
    recentArcs,
    updatedAt,
  };
}
