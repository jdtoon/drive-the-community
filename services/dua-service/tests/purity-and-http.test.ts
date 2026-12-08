import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApprovedInput, FIXED_NOW, makeHash } from "./fixtures.js";
import { createDuaServiceTestHarness, type DuaServiceTestHarness } from "./sqlite-d1-harness.js";

vi.mock("cloudflare:workers", () => ({
  WorkerEntrypoint: class {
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

describe("dua-service purity & fail-closed HTTP invariants", () => {
  let harness: DuaServiceTestHarness;

  beforeEach(() => {
    harness = createDuaServiceTestHarness();
  });

  afterEach(() => {
    harness.closeAll();
  });

  it("fails closed with 503 UPSTREAM_UNAVAILABLE on direct HTTP fetch()", async () => {
    const { default: worker } = await import("../src/index.js");
    const response = worker.fetch();

    expect(response.status).toBe(503);
    expect(response.headers.get("content-type")).toContain("application/json");
    const body = (await response.json()) as { code: string; error: string };
    expect(body.code).toBe("UPSTREAM_UNAVAILABLE");
    expect(body.error.length).toBeGreaterThan(0);
  });

  it("delegates DuaService WorkerEntrypoint RPC methods with injected clock", async () => {
    const { DuaService } = await import("../src/index.js");
    const service = new DuaService({} as ExecutionContext, harness.env as unknown as Env, {
      now: () => FIXED_NOW,
    });

    const input = buildApprovedInput({ duaId: "emea_01JRPCENTRY00001" });
    const submitted = await service.submitApprovedDua(input);
    expect(submitted.status).toBe("approved");

    const feed = await service.listNightWatchFeed({ shard: "emea" });
    expect(feed.items.map((item) => item.duaId)).toEqual([input.duaId]);

    const ameen = await service.recordAmeen({
      duaId: input.duaId,
      shard: "emea",
      deviceSessionHash: makeHash("1"),
      watcherCityLabel: "Cairo",
      createdAt: FIXED_NOW.toISOString(),
    });
    expect(ameen.ameenCount).toBe(1);

    const mine = await service.getMyDuasByReceiptHashes({ receiptHashes: [input.receiptHash] });
    expect(mine.items).toHaveLength(1);
    expect(mine.items[0]?.status).toBe("approved");

    const flagged = await service.flagDua({
      duaId: input.duaId,
      shard: "emea",
      reason: "spam",
      reporterSessionHash: makeHash("2"),
      createdAt: FIXED_NOW.toISOString(),
    });
    expect(flagged.flagged).toBe(true);

    const resolved = await service.resolveModerationItem({
      duaId: input.duaId,
      shard: "emea",
      resolution: "approve",
      moderatorId: "mod-1",
      reasonNote: "Confirmed valid supplication.",
      resolvedAt: FIXED_NOW.toISOString(),
    });
    expect(resolved.resolved).toBe(true);

    const deleted = await service.deleteByReceiptHash({
      duaId: input.duaId,
      shard: "emea",
      receiptHash: input.receiptHash,
    });
    expect(deleted.deleted).toBe(true);
  });

  it("contains zero Date.now(), new Date(), or Math.random() in src/handlers/*, src/db/*, and src/crypto/*", () => {
    const testsDir = dirname(fileURLToPath(import.meta.url));
    const srcDir = join(testsDir, "..", "src");
    const pureDirs = ["handlers", "db", "crypto"];

    for (const subDir of pureDirs) {
      const files = collectTsFiles(join(srcDir, subDir));
      expect(files.length).toBeGreaterThan(0);
      for (const file of files) {
        const content = readFileSync(file, "utf8");
        expect(content, file).not.toMatch(/\bDate\.now\b/);
        expect(content, file).not.toMatch(/\bnew\s+Date\b/);
        expect(content, file).not.toMatch(/\bMath\.random\b/);
      }
    }
  });
});
