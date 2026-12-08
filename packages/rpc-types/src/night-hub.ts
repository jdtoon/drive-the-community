import { z } from "zod";
import {
  cityLabelSchema,
  duaCategorySchema,
  duaIdSchema,
  isoDatetimeSchema,
  latSchema,
  lonSchema,
  regionShardSchema,
} from "./common.js";

export const broadcastDuaArcInputSchema = z.object({
  duaId: duaIdSchema,
  shard: regionShardSchema,
  category: duaCategorySchema,
  originCityLabel: cityLabelSchema,
  originLat: latSchema.optional(),
  originLon: lonSchema.optional(),
  targetShard: regionShardSchema,
  targetCityLabel: cityLabelSchema.optional(),
  targetLat: latSchema.optional(),
  targetLon: lonSchema.optional(),
  timestamp: isoDatetimeSchema,
});
export type BroadcastDuaArcInput = z.infer<typeof broadcastDuaArcInputSchema>;

export const broadcastAmeenArcInputSchema = z.object({
  duaId: duaIdSchema,
  shard: regionShardSchema,
  fromCityLabel: cityLabelSchema.optional(),
  fromLat: latSchema.optional(),
  fromLon: lonSchema.optional(),
  toCityLabel: cityLabelSchema,
  toLat: latSchema.optional(),
  toLon: lonSchema.optional(),
  timestamp: isoDatetimeSchema,
});
export type BroadcastAmeenArcInput = z.infer<typeof broadcastAmeenArcInputSchema>;

export const globeSnapshotInputSchema = z.object({
  shard: regionShardSchema.optional(),
});
export type GlobeSnapshotInput = z.infer<typeof globeSnapshotInputSchema>;

export const activeCityBeaconSchema = z.object({
  cityLabel: cityLabelSchema,
  shard: regionShardSchema,
  lat: latSchema,
  lon: lonSchema,
  activeCount: z.number().int().min(0),
});
export type ActiveCityBeacon = z.infer<typeof activeCityBeaconSchema>;

export const globeRecentArcSchema = z.object({
  type: z.enum(["dua", "ameen"]),
  fromCity: cityLabelSchema,
  fromLat: latSchema,
  fromLon: lonSchema,
  toCity: cityLabelSchema,
  toLat: latSchema,
  toLon: lonSchema,
  ts: isoDatetimeSchema,
});
export type GlobeRecentArc = z.infer<typeof globeRecentArcSchema>;

export const globePresenceSnapshotSchema = z.object({
  totalLightsAwake: z.number().int().min(0),
  activeCitiesCount: z.number().int().min(0),
  beacons: z.array(activeCityBeaconSchema),
  recentArcsCount: z.number().int().min(0),
  recentArcs: z.array(globeRecentArcSchema).max(36).optional(),
  updatedAt: isoDatetimeSchema,
});
export type GlobePresenceSnapshot = z.infer<typeof globePresenceSnapshotSchema>;

export interface NightHubServiceRpc {
  broadcastDuaArc(input: BroadcastDuaArcInput): Promise<void>;
  broadcastAmeenArc(input: BroadcastAmeenArcInput): Promise<void>;
  getGlobePresenceSnapshot(input?: GlobeSnapshotInput): Promise<GlobePresenceSnapshot>;
}
