import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CURATED_WORLD_CITIES, guessCityFromTimezone, type ShardRegion } from "../src/index.js";

function expectedShardRegion(lon: number): ShardRegion {
  if (lon < -30) return "americas";
  if (lon < 60) return "emea";
  return "apac";
}

describe("CURATED_WORLD_CITIES & guessCityFromTimezone", () => {
  it("contains at least 40 unique cities with ADR-002 consistent shard regions", () => {
    expect(CURATED_WORLD_CITIES.length).toBeGreaterThanOrEqual(40);

    const ids = new Set<string>();
    for (const city of CURATED_WORLD_CITIES) {
      expect(city.id.length).toBeGreaterThan(0);
      expect(city.name.length).toBeGreaterThan(0);
      expect(city.country.length).toBeGreaterThan(0);
      expect(city.timezone.length).toBeGreaterThan(0);
      expect(Number.isFinite(city.lat)).toBe(true);
      expect(Number.isFinite(city.lon)).toBe(true);
      expect(city.lat).toBeGreaterThanOrEqual(-90);
      expect(city.lat).toBeLessThanOrEqual(90);
      expect(city.lon).toBeGreaterThanOrEqual(-180);
      expect(city.lon).toBeLessThanOrEqual(180);
      expect(city.region).toBe(expectedShardRegion(city.lon));
      expect(ids.has(city.id)).toBe(false);
      ids.add(city.id);
    }
  });

  it("resolves all 6 golden cities via IANA timezone and falls back cleanly for unknown/empty TZ", () => {
    expect(guessCityFromTimezone("Africa/Johannesburg").name).toBe("Johannesburg");
    expect(guessCityFromTimezone("Asia/Riyadh").name).toBe("Makkah");
    expect(guessCityFromTimezone("Europe/London").name).toBe("London");
    expect(guessCityFromTimezone("Asia/Jakarta").name).toBe("Jakarta");
    expect(guessCityFromTimezone("America/Detroit").name).toBe("Detroit");
    expect(guessCityFromTimezone("Europe/Oslo").name).toBe("Oslo");

    // Prefix fallbacks
    expect(guessCityFromTimezone("America/Port_of_Spain").region).toBe("americas");
    expect(guessCityFromTimezone("Australia/Hobart").region).toBe("apac");
    expect(guessCityFromTimezone("Pacific/Auckland").region).toBe("apac");
    expect(guessCityFromTimezone("Europe/Vilnius").region).toBe("emea");
    expect(guessCityFromTimezone("Africa/Gaborone").region).toBe("emea");
    expect(["emea", "apac"]).toContain(guessCityFromTimezone("Asia/Samarkand").region);

    // Unknown & empty fallback
    const unknown = guessCityFromTimezone("Mars/Olympus_Mons");
    const empty = guessCityFromTimezone("");
    const whitespace = guessCityFromTimezone("   ");
    expect(unknown.id.length).toBeGreaterThan(0);
    expect(empty.id).toBe(unknown.id);
    expect(whitespace.id).toBe(unknown.id);
  });
});

describe("@final-third/solar-math purity & zero-dependency invariants", () => {
  it("contains zero Date.now(), parameterless new Date(), or Math.random() calls in src/**", () => {
    const testsDir = dirname(fileURLToPath(import.meta.url));
    const pkgDir = join(testsDir, "..");
    const srcDir = join(pkgDir, "src");
    const pkgJson = JSON.parse(readFileSync(join(pkgDir, "package.json"), "utf8")) as {
      dependencies?: Record<string, string>;
    };

    expect(pkgJson.dependencies).toBeUndefined();

    const files = readdirSync(srcDir).filter((f) => f.endsWith(".ts"));
    expect(files.length).toBeGreaterThan(0);

    for (const file of files) {
      const content = readFileSync(join(srcDir, file), "utf8");
      expect(content).not.toMatch(/\bDate\.now\s*\(/);
      expect(content).not.toMatch(/\bnew\s+Date\s*\(\s*\)/);
      expect(content).not.toMatch(/\bMath\.random\s*\(/);
    }
  });
});
