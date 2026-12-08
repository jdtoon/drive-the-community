import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createNightHubTestHarness,
  FIXED_NOW,
  installCloudflareRuntimeMocks,
} from "./do-harness.js";

vi.mock("cloudflare:workers", () => ({
  WorkerEntrypoint: class {
    protected readonly ctx: unknown;
    protected readonly env: unknown;

    constructor(ctx: unknown, env: unknown) {
      this.ctx = ctx;
      this.env = env;
    }
  },
  DurableObject: class {
    protected readonly ctx: unknown;
    protected readonly env: unknown;

    constructor(ctx: unknown, env: unknown) {
      this.ctx = ctx;
      this.env = env;
    }
  },
}));

function collectTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    const stats = statSync(fullPath);
    if (stats.isDirectory()) {
      results.push(...collectTsFiles(fullPath));
    } else if (entry.endsWith(".ts")) {
      results.push(fullPath);
    }
  }
  return results;
}

describe("NightHubService routing, coordinate fallbacks, HTTP rejection & purity", () => {
  let restoreGlobals: () => void;
  let harness: Awaited<ReturnType<typeof createNightHubTestHarness>>;

  beforeEach(async () => {
    restoreGlobals = installCloudflareRuntimeMocks();
    harness = await createNightHubTestHarness({ now: () => FIXED_NOW });
  });

  afterEach(() => {
    harness.closeAll();
    restoreGlobals();
  });

  it("fails closed with 503 UPSTREAM_UNAVAILABLE on direct Worker HTTP fetch()", async () => {
    const { default: worker } = await import("../src/index.js");
    const response = worker.fetch();

    expect(response.status).toBe(503);
    expect(response.headers.get("content-type")).toContain("application/json");
    const body = (await response.json()) as { code: string; error: string };
    expect(body.code).toBe("UPSTREAM_UNAVAILABLE");
    expect(body.error.length).toBeGreaterThan(0);
  });

  it("returns structured 400 errors on invalid Upgrade or shard in NightHubService.fetch()", async () => {
    const noUpgrade = await harness.service.fetch(
      new Request("https://internal/api/globe/ws?shard=emea"),
    );
    expect(noUpgrade.status).toBe(400);
    expect(((await noUpgrade.json()) as { code: string }).code).toBe("VALIDATION_ERROR");

    const badShard = await harness.service.fetch(
      new Request("https://internal/api/globe/ws?shard=mars", {
        headers: { Upgrade: "websocket" },
      }),
    );
    expect(badShard.status).toBe(400);
    expect(((await badShard.json()) as { code: string }).code).toBe("SHARD_ROUTING_ERROR");

    const regionWs = await harness.service.fetch(
      new Request("https://internal/api/globe/ws?region=apac", {
        headers: { Upgrade: "websocket" },
      }),
    );
    expect(regionWs.status).toBe(101);
    expect(harness.requestedNames).toContain("hub-apac");
  });

  it("routes getByName('hub-' + shard) across all 3 shards and merges global snapshot capped at 12 arcs", async () => {
    for (let i = 0; i < 6; i += 1) {
      await harness.service.broadcastDuaArc({
        duaId: `emea_01JEMEA000000${i}`,
        shard: "emea",
        category: "healing",
        originCityLabel: "Makkah",
        targetShard: "emea",
        timestamp: `2026-12-08T03:0${i}:00.000Z`,
      });
      await harness.service.broadcastDuaArc({
        duaId: `apac_01JAPAC000000${i}`,
        shard: "apac",
        category: "guidance",
        originCityLabel: "Jakarta",
        targetShard: "apac",
        timestamp: `2026-12-08T03:1${i}:00.000Z`,
      });
      await harness.service.broadcastAmeenArc({
        duaId: `amer_01JAMER000000${i}`,
        shard: "americas",
        toCityLabel: "New York",
        timestamp: `2026-12-08T03:2${i}:00.000Z`,
      });
    }

    expect(new Set(harness.requestedNames)).toEqual(
      new Set(["hub-emea", "hub-apac", "hub-americas"]),
    );

    // Distinct peer-city fallback prevents zero-length arcs when origin === target
    const emeaSnapshot = await harness.service.getGlobePresenceSnapshot({ shard: "emea" });
    expect(emeaSnapshot.recentArcs?.[0]).toMatchObject({
      type: "dua",
      fromCity: "Makkah",
      toCity: "Cairo",
    });

    const amerSnapshot = await harness.service.getGlobePresenceSnapshot({ shard: "americas" });
    expect(amerSnapshot.recentArcs?.[0]).toMatchObject({
      type: "ameen",
      fromCity: "Detroit",
      toCity: "New York",
    });

    // Global snapshot merges all 3 hubs and caps recentArcs to 12 sorted descending by ts
    await harness.service.fetch(
      new Request("https://internal/api/globe/ws?shard=emea&cityLabel=Makkah", {
        headers: { Upgrade: "websocket" },
      }),
    );
    await harness.service.fetch(
      new Request("https://internal/api/globe/ws?shard=apac&cityLabel=Jakarta", {
        headers: { Upgrade: "websocket" },
      }),
    );

    const globalSnapshot = await harness.service.getGlobePresenceSnapshot();
    expect(globalSnapshot.totalLightsAwake).toBe(2);
    expect(globalSnapshot.activeCitiesCount).toBe(2);
    expect(globalSnapshot.recentArcsCount).toBe(12);
    expect(globalSnapshot.recentArcs).toHaveLength(12);
    expect(globalSnapshot.recentArcs?.[0]?.ts).toBe("2026-12-08T03:25:00.000Z");
  });

  it("keeps src/validation.ts 100% pure (zero Date.now, new Date, Math.random, fetch)", () => {
    const testsDir = dirname(fileURLToPath(import.meta.url));
    const validationPath = join(testsDir, "..", "src", "validation.ts");
    const content = readFileSync(validationPath, "utf8");

    expect(content).not.toMatch(/\bDate\.now\b/);
    expect(content).not.toMatch(/\bnew\s+Date\b/);
    expect(content).not.toMatch(/\bMath\.random\b/);
    expect(content).not.toMatch(/\bfetch\s*\(/);

    const srcFiles = collectTsFiles(join(testsDir, "..", "src"));
    for (const file of srcFiles) {
      const src = readFileSync(file, "utf8");
      expect(src).not.toMatch(/\bMath\.random\b/);
      expect(src).not.toMatch(/\bDate\.now\b/);
    }
  });
});
