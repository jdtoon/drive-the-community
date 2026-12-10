import { describe, expect, it } from "vitest";
import { makeDuaId, normalizeLongitude, shardForLongitude, shardFromDuaId } from "../src/index.js";

/**
 * C5 Horizontal Expansion Invariant Proof:
 * Demonstrates adding a hypothetical 4th regional shard (`mena`, carving [25, 60) out of `emea`)
 * WITHOUT migrating any existing rows from `ft-dua-emea-*`.
 *
 * Key invariant:
 * - New writes in [25, 60) receive `mena_` IDs and land on the new `mena` shard.
 * - Pre-existing `emea_` IDs (including ones originally created for Cairo/Makkah/Dubai)
 *   continue resolving strictly to `"emea"` via their immutable ID prefix.
 */
type ExpandedShard = "emea" | "mena" | "apac" | "americas";

const MENA_MIN_LON = 25;
const EMEA_MIN_LON = -30;
const APAC_MIN_LON = 60;

function expandedShardForLongitude(lon: number): ExpandedShard {
  const normalized = normalizeLongitude(lon);
  if (normalized < EMEA_MIN_LON) return "americas";
  if (normalized < MENA_MIN_LON) return "emea";
  if (normalized < APAC_MIN_LON) return "mena";
  return "apac";
}

function expandedPrefixForShard(shard: ExpandedShard): string {
  switch (shard) {
    case "americas":
      return "amer";
    case "emea":
      return "emea";
    case "mena":
      return "mena";
    case "apac":
      return "apac";
  }
}

function expandedShardFromDuaId(id: string): ExpandedShard | null {
  const sep = id.indexOf("_");
  if (sep <= 0) return null;
  const prefix = id.slice(0, sep);
  if (prefix === "emea") return "emea";
  if (prefix === "mena") return "mena";
  if (prefix === "apac") return "apac";
  if (prefix === "amer") return "americas";
  return null;
}

describe("4th-shard horizontal expansion invariant (C5)", () => {
  it("routes new writes in [25, 60) to mena while keeping [-30, 25) on emea", () => {
    // Cities previously in EMEA that fall into the new MENA band [25, 60)
    const menaLongitudes = [
      { city: "Cairo", lon: 31.2357 },
      { city: "Makkah", lon: 39.8262 },
      { city: "Dubai", lon: 55.2708 },
    ];
    for (const { lon } of menaLongitudes) {
      expect(shardForLongitude(lon)).toBe("emea");
      expect(expandedShardForLongitude(lon)).toBe("mena");
    }

    // Western EMEA cities in [-30, 25) remain on emea
    expect(expandedShardForLongitude(-0.1276)).toBe("emea"); // London
    expect(expandedShardForLongitude(-7.5898)).toBe("emea"); // Casablanca
    expect(expandedShardForLongitude(18.4241)).toBe("emea"); // Cape Town

    // Existing americas and apac bands are untouched
    expect(expandedShardForLongitude(-74.006)).toBe("americas"); // New York
    expect(expandedShardForLongitude(106.8456)).toBe("apac"); // Jakarta
  });

  it("keeps pre-existing emea_* dua IDs pinned to emea with zero row migration", () => {
    // Pre-expansion dua created for Makkah (lon 39.8262) under 3-shard topology
    const preExpansionShard = shardForLongitude(39.8262);
    expect(preExpansionShard).toBe("emea");
    const legacyMakkahDuaId = makeDuaId(preExpansionShard, "01JFA1234567890ABCDEFGHJKM");
    expect(legacyMakkahDuaId).toBe("emea_01JFA1234567890ABCDEFGHJKM");

    // Post-expansion dua created for Makkah under 4-shard topology
    const postExpansionShard = expandedShardForLongitude(39.8262);
    expect(postExpansionShard).toBe("mena");
    const newMakkahDuaId = `${expandedPrefixForShard(postExpansionShard)}_01JFB9876543210ABCDEFGHJKM`;
    expect(newMakkahDuaId).toBe("mena_01JFB9876543210ABCDEFGHJKM");

    // Legacy ID stays pinned to "emea" — zero data migration required
    expect(expandedShardFromDuaId(legacyMakkahDuaId)).toBe("emea");
    expect(shardFromDuaId(legacyMakkahDuaId)).toEqual({ ok: true, value: "emea" });

    // New ID routes cleanly to "mena"
    expect(expandedShardFromDuaId(newMakkahDuaId)).toBe("mena");
  });

  it("rejects unknown 4th-shard prefixes cleanly in the 3-shard router until enabled", () => {
    const res = shardFromDuaId("mena_01JFB9876543210ABCDEFGHJKM");
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("SHARD_ROUTING_ERROR");
      expect(res.error.details?.reason).toBe("unknown_prefix");
    }
  });
});
