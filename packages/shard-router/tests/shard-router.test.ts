import { describe, expect, it } from "vitest";
import {
  assertNever,
  type DuaId,
  makeDuaId,
  normalizeLongitude,
  prefixForShard,
  REGION_SHARDS,
  type RegionShard,
  resolveShardBinding,
  shardForLongitude,
  shardFromDuaId,
} from "../src/index.js";

describe("REGION_SHARDS & longitude normalization", () => {
  it("exports the three canonical region shards", () => {
    expect(REGION_SHARDS).toEqual(["emea", "apac", "americas"]);
  });

  it.each([
    [-180, -180],
    [-30.0001, -30.0001],
    [-30, -30],
    [0, 0],
    [-0, 0],
    [59.9999, 59.9999],
    [60, 60],
    [180, 180],
    [-181, 179],
    [181, -179],
    [360, 0],
    [-360, 0],
    [540, 180],
  ])("normalizes longitude %s -> %s", (input, expected) => {
    const normalized = normalizeLongitude(input);
    expect(normalized).toBe(expected);
    if (expected === 0) {
      expect(Object.is(normalized, -0)).toBe(false);
    }
  });

  it.each([
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  ])("rejects non-finite longitude %s with RangeError", (badLon) => {
    expect(() => normalizeLongitude(badLon)).toThrow(RangeError);
    expect(() => shardForLongitude(badLon)).toThrow(RangeError);
  });
});

describe("shardForLongitude band boundaries & cities", () => {
  it.each<[number, RegionShard]>([
    [-180, "americas"],
    [-30.0001, "americas"],
    [-30, "emea"],
    [0, "emea"],
    [59.9999, "emea"],
    [60, "apac"],
    [180, "apac"],
    [-181, "apac"],
    [181, "americas"],
    [360, "emea"],
    [-360, "emea"],
    [540, "apac"],
  ])("routes boundary/wrapped longitude %s -> %s", (lon, expectedShard) => {
    expect(shardForLongitude(lon)).toBe(expectedShard);
  });

  it.each<[string, number, RegionShard]>([
    ["Johannesburg", 28.0473, "emea"],
    ["Jakarta", 106.8456, "apac"],
    ["Detroit", -83.0458, "americas"],
    ["Makkah", 39.8262, "emea"],
    ["Sao Paulo", -46.6333, "americas"],
    ["Tokyo", 139.6503, "apac"],
  ])("routes %s (%s) -> %s", (_city, lon, expectedShard) => {
    expect(shardForLongitude(lon)).toBe(expectedShard);
  });
});

describe("prefixForShard, makeDuaId & shardFromDuaId", () => {
  it("maps each shard to its canonical prefix", () => {
    expect(prefixForShard("emea")).toBe("emea");
    expect(prefixForShard("apac")).toBe("apac");
    expect(prefixForShard("americas")).toBe("amer");
  });

  it.each<[RegionShard, string, DuaId]>([
    ["emea", "01JABCDEF1234567890", "emea_01JABCDEF1234567890"],
    ["apac", "01JXYZ12-AB90", "apac_01JXYZ12-AB90"],
    ["americas", "abc123", "amer_abc123"],
    ["americas", "A".repeat(64), `amer_${"A".repeat(64)}`],
  ])("round-trips makeDuaId(%s, %s) -> %s", (shard, ulid, expectedId) => {
    const id = makeDuaId(shard, ulid);
    expect(id).toBe(expectedId);

    const parsed = shardFromDuaId(id);
    expect(parsed).toEqual({ ok: true, value: shard });
  });

  it.each([
    "",
    "short",
    "-abc123",
    "abc_123",
    "abc 123",
    "abc\t123",
    "abc!123",
    "A".repeat(65),
  ])("makeDuaId rejects invalid ULID %j with RangeError", (badUlid) => {
    expect(() => makeDuaId("emea", badUlid)).toThrow(RangeError);
  });

  it.each([
    "americas_abc123",
    "",
    "emea",
    "emea_",
    "emea_ab",
    "emea_abcde",
    "emea_abc_def",
    "unknown_abc1234",
    "emea_abc 123",
    "emea_-abc123",
    "EMEA_abc123",
    `emea_${"a".repeat(65)}`,
    `emea_${"a".repeat(76)}`,
  ])("shardFromDuaId rejects malformed ID %j without throwing", (badId) => {
    const result = shardFromDuaId(badId);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("SHARD_ROUTING_ERROR");
      expect(result.error.status).toBe(400);
      expect(result.error.message.length).toBeGreaterThan(0);
    }
  });

  it("shardFromDuaId rejects non-string runtime inputs cleanly", () => {
    for (const badInput of [null, undefined, 12345, {}]) {
      const result = shardFromDuaId(badInput as unknown as string);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe("SHARD_ROUTING_ERROR");
        expect(result.error.status).toBe(400);
      }
    }
  });
});

describe("resolveShardBinding & assertNever", () => {
  it("resolves the exact binding for each shard", () => {
    const bindings = {
      emea: { dbName: "ft-dua-emea" },
      apac: { dbName: "ft-dua-apac" },
      americas: { dbName: "ft-dua-americas" },
    } as const;

    expect(resolveShardBinding(bindings, "emea")).toBe(bindings.emea);
    expect(resolveShardBinding(bindings, "apac")).toBe(bindings.apac);
    expect(resolveShardBinding(bindings, "americas")).toBe(bindings.americas);
  });

  it("throws when a resolved binding is undefined or null or shard is invalid", () => {
    const missingEmea = {
      emea: undefined,
      apac: { dbName: "ft-dua-apac" },
      americas: { dbName: "ft-dua-americas" },
    } as unknown as Readonly<Record<RegionShard, { dbName: string }>>;

    const nullApac = {
      emea: { dbName: "ft-dua-emea" },
      apac: null,
      americas: { dbName: "ft-dua-americas" },
    } as unknown as Readonly<Record<RegionShard, { dbName: string }>>;

    expect(() => resolveShardBinding(missingEmea, "emea")).toThrow(Error);
    expect(() => resolveShardBinding(nullApac, "apac")).toThrow(Error);
    expect(() => resolveShardBinding(missingEmea, "invalid" as unknown as RegionShard)).toThrow(
      Error,
    );
  });

  it("assertNever throws on unexpected runtime values", () => {
    expect(() => assertNever("unexpected" as unknown as never)).toThrow(Error);
  });
});
