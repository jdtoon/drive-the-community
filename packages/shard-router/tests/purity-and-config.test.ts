import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

describe("@final-third/shard-router purity & dependency invariants", () => {
  it("has zero runtime dependencies and zero Date.now, Math.random, fetch, or @final-third/errors in src/**", () => {
    const testsDir = dirname(fileURLToPath(import.meta.url));
    const pkgDir = join(testsDir, "..");
    const srcDir = join(pkgDir, "src");
    const pkgJson = JSON.parse(readFileSync(join(pkgDir, "package.json"), "utf8")) as {
      dependencies?: Record<string, string>;
    };

    expect(Object.keys(pkgJson.dependencies ?? {})).toHaveLength(0);

    const files = collectTsFiles(srcDir);
    expect(files.length).toBeGreaterThan(0);

    for (const file of files) {
      const content = readFileSync(file, "utf8");
      expect(content).not.toMatch(/\bDate\.now\b/);
      expect(content).not.toMatch(/\bnew\s+Date\b/);
      expect(content).not.toMatch(/\bMath\.random\b/);
      expect(content).not.toMatch(/\bfetch\s*\(/);
      expect(content).not.toContain("@final-third/errors");
    }
  });
});

interface EnvConfig {
  readonly d1: {
    readonly directoryAudit: string;
    readonly shards: {
      readonly emea: string;
      readonly apac: string;
      readonly americas: string;
    };
  };
  readonly d1Ids: {
    readonly directoryAudit: string;
    readonly shards: {
      readonly emea: string;
      readonly apac: string;
      readonly americas: string;
    };
  };
  readonly r2: {
    readonly contentCache: string;
  };
}

interface EnvironmentsManifest {
  readonly cloudflare: {
    readonly accountId: string;
  };
  readonly environments: {
    readonly staging: EnvConfig;
    readonly production: EnvConfig;
  };
}

describe("environments.json D1 & R2 structural invariants", () => {
  it("pins Cloudflare account 34fb and defines 8 distinct non-empty D1 UUIDs across staging & production", () => {
    const testsDir = dirname(fileURLToPath(import.meta.url));
    const repoRoot = join(testsDir, "..", "..", "..");
    const manifest = JSON.parse(
      readFileSync(join(repoRoot, "environments.json"), "utf8"),
    ) as EnvironmentsManifest;

    expect(manifest.cloudflare.accountId).toBe("5732073e8e2929e69b8ee7b47b5734fb");

    const { staging, production } = manifest.environments;

    expect(staging.d1).toEqual({
      directoryAudit: "ft-directory-audit-staging",
      shards: {
        emea: "ft-dua-emea-staging",
        apac: "ft-dua-apac-staging",
        americas: "ft-dua-americas-staging",
      },
    });
    expect(staging.r2.contentCache).toBe("ft-content-cache-staging");

    expect(production.d1).toEqual({
      directoryAudit: "ft-directory-audit-prod",
      shards: {
        emea: "ft-dua-emea-prod",
        apac: "ft-dua-apac-prod",
        americas: "ft-dua-americas-prod",
      },
    });
    expect(production.r2.contentCache).toBe("ft-content-cache-prod");

    const stagingIds = [
      staging.d1Ids?.directoryAudit,
      staging.d1Ids?.shards?.emea,
      staging.d1Ids?.shards?.apac,
      staging.d1Ids?.shards?.americas,
    ];
    const prodIds = [
      production.d1Ids?.directoryAudit,
      production.d1Ids?.shards?.emea,
      production.d1Ids?.shards?.apac,
      production.d1Ids?.shards?.americas,
    ];

    expect(stagingIds).toHaveLength(4);
    expect(prodIds).toHaveLength(4);

    for (const id of [...stagingIds, ...prodIds]) {
      expect(typeof id).toBe("string");
      expect(id.length).toBeGreaterThan(0);
      expect(id).toMatch(UUID_REGEX);
    }

    expect(new Set(stagingIds).size).toBe(4);
    expect(new Set(prodIds).size).toBe(4);
    expect(new Set([...stagingIds, ...prodIds]).size).toBe(8);
  });
});
