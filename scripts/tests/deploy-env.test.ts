import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  assertCloudflareCredentials,
  assertPinnedAccountId,
  buildD1MigrationPlan,
  buildDeployPlan,
  buildPlaceholderWorkerSource,
  buildPlaceholderWranglerConfig,
  collectDeployedWorkersFromOutputDir,
  D1_MIGRATION_ORDER,
  getAllEnvWorkerNames,
  isNoPriorVersionRollbackError,
  listExistingWorkerScripts,
  PINNED_ACCOUNT_ID,
  parseDeployArgs,
  parseRollbackArgs,
  parseWranglerOutputNdjson,
  sanitizePlaceholderChildEnv,
  validateEnvironmentConfig,
} from "../lib/deploy-env-helpers.mjs";

const TESTS_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(TESTS_DIR, "..", "..");
const ENVIRONMENTS_JSON = JSON.parse(readFileSync(join(REPO_ROOT, "environments.json"), "utf8"));

function runScript(
  scriptRelPath: string,
  args: readonly string[],
  envOverrides: Record<string, string | undefined>,
): { exitCode: number; output: string } {
  const cleanEnv: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (v !== undefined) cleanEnv[k] = v;
  }
  for (const [k, v] of Object.entries(envOverrides)) {
    if (v === undefined) {
      delete cleanEnv[k];
    } else {
      cleanEnv[k] = v;
    }
  }

  try {
    const stdout = execFileSync(process.execPath, [join(REPO_ROOT, scriptRelPath), ...args], {
      cwd: REPO_ROOT,
      env: cleanEnv,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { exitCode: 0, output: stdout };
  } catch (err) {
    const execErr = err as { status?: number; stdout?: string; stderr?: string };
    return {
      exitCode: execErr.status ?? 1,
      output: `${execErr.stdout ?? ""}\n${execErr.stderr ?? ""}`,
    };
  }
}

describe("Cloudflare account ID & credential guardrails", () => {
  it("accepts strictly 5732073e8e2929e69b8ee7b47b5734fb and rejects missing or wrong account IDs", () => {
    expect(PINNED_ACCOUNT_ID).toBe("5732073e8e2929e69b8ee7b47b5734fb");
    expect(
      assertPinnedAccountId({ CLOUDFLARE_ACCOUNT_ID: PINNED_ACCOUNT_ID }, ENVIRONMENTS_JSON),
    ).toBe(PINNED_ACCOUNT_ID);

    expect(() => assertPinnedAccountId({})).toThrow(/CLOUDFLARE_ACCOUNT_ID/);
    expect(() => assertPinnedAccountId({ CLOUDFLARE_ACCOUNT_ID: "" })).toThrow(
      /CLOUDFLARE_ACCOUNT_ID/,
    );
    expect(() =>
      assertPinnedAccountId({ CLOUDFLARE_ACCOUNT_ID: "dfd80000000000000000000000000000" }),
    ).toThrow(/mismatch/i);
    expect(() =>
      assertPinnedAccountId(
        { CLOUDFLARE_ACCOUNT_ID: PINNED_ACCOUNT_ID },
        { cloudflare: { accountId: "dfd80000000000000000000000000000" } },
      ),
    ).toThrow(/mismatch/i);
  });

  it("requires CLOUDFLARE_API_TOKEN unless dryRun is true", () => {
    expect(() =>
      assertCloudflareCredentials({ CLOUDFLARE_ACCOUNT_ID: PINNED_ACCOUNT_ID }, { dryRun: false }),
    ).toThrow(/CLOUDFLARE_API_TOKEN/);

    expect(
      assertCloudflareCredentials({ CLOUDFLARE_ACCOUNT_ID: PINNED_ACCOUNT_ID }, { dryRun: true }),
    ).toEqual({ accountId: PINNED_ACCOUNT_ID, apiToken: null });

    expect(
      assertCloudflareCredentials(
        { CLOUDFLARE_ACCOUNT_ID: PINNED_ACCOUNT_ID, CLOUDFLARE_API_TOKEN: "tok-123" },
        { dryRun: false },
      ),
    ).toEqual({ accountId: PINNED_ACCOUNT_ID, apiToken: "tok-123" });
  });
});

describe("CLI arg parsing, --env validation & deterministic deploy plan", () => {
  it("rejects unknown or missing --env and invalid flags", () => {
    expect(() => parseDeployArgs([])).toThrow(/Invalid or missing --env/);
    expect(() => parseDeployArgs(["--env", "dev"])).toThrow(/Invalid or missing --env/);
    expect(() => parseDeployArgs(["--env", "prod"])).toThrow(/Invalid or missing --env/);
    expect(() => parseDeployArgs(["--env", "staging", "--sha", ""])).toThrow(
      /Missing value for --sha/,
    );
    expect(() => parseDeployArgs(["--env", "staging", "--sha="])).toThrow(
      /Missing value for --sha/,
    );
    expect(() => parseDeployArgs(["--env", "staging", "--unknown"])).toThrow(/Unknown deploy flag/);

    expect(parseDeployArgs(["--env", "staging", "--sha", "abc123", "--dry-run"])).toEqual({
      env: "staging",
      sha: "abc123",
      release: null,
      dryRun: true,
    });

    expect(() => parseRollbackArgs(["--env", "dev"])).toThrow(/Invalid or missing --env/);
    expect(() => parseRollbackArgs(["--env", "staging", "--version-id", "v1"])).toThrow(
      /--version-id requires --worker/,
    );
    expect(parseRollbackArgs(["--env", "production", "--all", "--dry-run"])).toEqual({
      env: "production",
      worker: null,
      versionId: null,
      all: true,
      dryRun: true,
      message: null,
    });
  });

  it("builds ordered staging & production plans from environments.json with present/absent skip logic", () => {
    expect(() => validateEnvironmentConfig(ENVIRONMENTS_JSON, "dev")).toThrow();

    const stagingEnv = validateEnvironmentConfig(ENVIRONMENTS_JSON, "staging");
    const d1Plan = buildD1MigrationPlan(stagingEnv);
    expect(d1Plan.map((d: { key: string }) => d.key)).toEqual(D1_MIGRATION_ORDER);
    expect(d1Plan.map((d: { dbName: string }) => d.dbName)).toEqual([
      "ft-directory-audit-staging",
      "ft-dua-emea-staging",
      "ft-dua-apac-staging",
      "ft-dua-americas-staging",
    ]);

    // Case 1: Only edge gateways exist (current pre-Wave-3 state)
    const preWave3Plan = buildDeployPlan(ENVIRONMENTS_JSON, "staging", {
      pathExists: (p: string) =>
        p === "services/public-gateway/wrangler.jsonc" ||
        p === "services/ops-gateway/wrangler.jsonc",
      hasMigrations: () => false,
    });
    expect(preWave3Plan.placeholders).toEqual([
      "final-third-dua-staging",
      "final-third-guardian-staging",
      "final-third-night-hub-staging",
      "final-third-content-staging",
    ]);
    expect(preWave3Plan.d1Migrations.every((d: { willApply: boolean }) => !d.willApply)).toBe(true);
    expect(preWave3Plan.internalServices.every((s: { present: boolean }) => !s.present)).toBe(true);
    expect(preWave3Plan.gateways.every((g: { present: boolean }) => g.present)).toBe(true);
    expect(preWave3Plan.pwas.every((p: { present: boolean }) => !p.present)).toBe(true);

    // Case 2: Wave 3/4 services, migrations, and PWAs present
    const fullProdPlan = buildDeployPlan(ENVIRONMENTS_JSON, "production", {
      pathExists: () => true,
      hasMigrations: () => true,
    });
    expect(fullProdPlan.d1Migrations.every((d: { willApply: boolean }) => d.willApply)).toBe(true);
    expect(fullProdPlan.d1Migrations.map((d: { dbName: string }) => d.dbName)).toEqual([
      "ft-directory-audit-prod",
      "ft-dua-emea-prod",
      "ft-dua-apac-prod",
      "ft-dua-americas-prod",
    ]);
    expect(fullProdPlan.internalServices.every((s: { present: boolean }) => s.present)).toBe(true);
    expect(fullProdPlan.pwas.every((p: { present: boolean }) => p.present)).toBe(true);
    expect(
      getAllEnvWorkerNames(validateEnvironmentConfig(ENVIRONMENTS_JSON, "production")),
    ).toEqual([
      "final-third-public-pwa",
      "final-third-ops-pwa",
      "final-third-launch",
      "final-third-public-gw",
      "final-third-ops-gw",
      "final-third-dua",
      "final-third-guardian",
      "final-third-night-hub",
      "final-third-content",
    ]);
  });

  it("generates valid workers_dev=false placeholder config & stub WorkerEntrypoint source", () => {
    const cfg = JSON.parse(buildPlaceholderWranglerConfig("final-third-dua-staging"));
    expect(cfg.account_id).toBe(PINNED_ACCOUNT_ID);
    expect(cfg.workers_dev).toBe(false);
    expect(cfg.compatibility_date).toBe("2026-12-07");
    expect(cfg.observability).toEqual({
      enabled: true,
      logs: { enabled: true },
      traces: { enabled: true },
    });

    const src = buildPlaceholderWorkerSource();
    for (const cls of ["DuaService", "GuardianService", "NightHubService", "ContentService"]) {
      expect(src).toContain(`export class ${cls} extends WorkerEntrypoint`);
    }
    expect(src).toContain("UPSTREAM_UNAVAILABLE");
  });
});

describe("placeholder child env sanitizer & NDJSON rollback parsing", () => {
  it("deletes WRANGLER_OUTPUT_FILE_DIRECTORY and WRANGLER_OUTPUT_FILE_PATH without mutating input", () => {
    const original = {
      CLOUDFLARE_API_TOKEN: "tok",
      WRANGLER_OUTPUT_FILE_DIRECTORY: "/tmp/wrangler-out",
      WRANGLER_OUTPUT_FILE_PATH: "/tmp/wrangler-out/file.json",
    };

    const sanitized = sanitizePlaceholderChildEnv(original);
    expect("WRANGLER_OUTPUT_FILE_DIRECTORY" in sanitized).toBe(false);
    expect("WRANGLER_OUTPUT_FILE_PATH" in sanitized).toBe(false);
    expect(sanitized.CLOUDFLARE_API_TOKEN).toBe("tok");
    expect(original.WRANGLER_OUTPUT_FILE_DIRECTORY).toBe("/tmp/wrangler-out");
  });

  it("parses multi-line NDJSON wrangler-output-*.json files cleanly and handles empty/missing dirs", () => {
    const ndjson = [
      JSON.stringify({ type: "wrangler-session", version: 1 }),
      "",
      JSON.stringify({ type: "version_create", worker_name: "ignored-worker" }),
      JSON.stringify({ type: "deploy", worker_name: "final-third-public-gw-staging" }),
      JSON.stringify({ type: "deploy", worker_name: "final-third-ops-gw-staging" }),
      JSON.stringify({ type: "deploy", worker_name: "final-third-public-gw-staging" }),
    ].join("\n");

    expect(parseWranglerOutputNdjson(ndjson)).toEqual([
      "final-third-public-gw-staging",
      "final-third-ops-gw-staging",
    ]);
    expect(parseWranglerOutputNdjson("")).toEqual([]);

    const tempDir = mkdtempSync(join(tmpdir(), "ft-ndjson-test-"));
    try {
      expect(collectDeployedWorkersFromOutputDir(tempDir)).toEqual([]);
      expect(collectDeployedWorkersFromOutputDir(join(tempDir, "missing"))).toEqual([]);

      writeFileSync(join(tempDir, "wrangler-output-1.json"), `${ndjson}\n`, "utf8");
      writeFileSync(
        join(tempDir, "wrangler-output-2.json"),
        `${JSON.stringify({ type: "deploy", worker_name: "final-third-dua-staging" })}\n`,
        "utf8",
      );
      writeFileSync(
        join(tempDir, "unrelated.json"),
        `${JSON.stringify({ type: "deploy", worker_name: "should-be-ignored" })}\n`,
        "utf8",
      );

      expect(collectDeployedWorkersFromOutputDir(tempDir)).toEqual([
        "final-third-public-gw-staging",
        "final-third-ops-gw-staging",
        "final-third-dua-staging",
      ]);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("detects first-deploy no-prior-version rollback messages and paginates worker scripts", async () => {
    expect(isNoPriorVersionRollbackError("Cannot roll back: worker has no previous version")).toBe(
      true,
    );
    expect(
      isNoPriorVersionRollbackError(
        "Could not find stable Worker Version to rollback to. Please try again with an explicit Version ID.",
      ),
    ).toBe(true);
    expect(
      isNoPriorVersionRollbackError("The Worker final-third-public-gw-staging has no deployments."),
    ).toBe(true);
    expect(isNoPriorVersionRollbackError("Authentication failed")).toBe(false);

    const pages: Record<string, unknown[]> = {
      "1": Array.from({ length: 100 }, (_, i) => ({ id: `worker-${i}` })),
      "2": [{ id: "final-third-dua-staging" }],
    };

    const fetched = await listExistingWorkerScripts(
      PINNED_ACCOUNT_ID,
      "tok",
      async (url: string) => {
        const page = new URL(url).searchParams.get("page") ?? "1";
        return new Response(
          JSON.stringify({
            success: true,
            result: pages[page] ?? [],
            result_info: { total_count: 101, total_pages: 2 },
          }),
          { status: 200 },
        );
      },
    );
    expect(fetched.size).toBe(101);
    expect(fetched.has("final-third-dua-staging")).toBe(true);
  });
});

describe("deploy-env.mjs and rollback-env.mjs CLI --dry-run & fail-fast guards", () => {
  it("runs deploy-env.mjs --env staging --dry-run and fails fast on wrong account ID", () => {
    const okRes = runScript("scripts/deploy-env.mjs", ["--env", "staging", "--dry-run"], {
      CLOUDFLARE_ACCOUNT_ID: PINNED_ACCOUNT_ID,
      CLOUDFLARE_API_TOKEN: undefined,
    });
    expect(okRes.exitCode, okRes.output).toBe(0);
    expect(okRes.output).toContain(PINNED_ACCOUNT_ID);
    expect(okRes.output).toContain("final-third-public-gw-staging");

    const badAccount = runScript("scripts/deploy-env.mjs", ["--env", "staging", "--dry-run"], {
      CLOUDFLARE_ACCOUNT_ID: "dfd80000000000000000000000000000",
    });
    expect(badAccount.exitCode).not.toBe(0);
    expect(badAccount.output).toContain("mismatch");
  });

  it("runs rollback-env.mjs --env staging --all --dry-run and fails fast on wrong account ID", () => {
    const okRes = runScript(
      "scripts/rollback-env.mjs",
      ["--env", "staging", "--all", "--dry-run"],
      {
        CLOUDFLARE_ACCOUNT_ID: PINNED_ACCOUNT_ID,
        CLOUDFLARE_API_TOKEN: undefined,
      },
    );
    expect(okRes.exitCode, okRes.output).toBe(0);
    expect(okRes.output).toContain("wrangler rollback");
    expect(okRes.output).toContain("D1 migrations are additive");

    const badAccount = runScript(
      "scripts/rollback-env.mjs",
      ["--env", "staging", "--all", "--dry-run"],
      {
        CLOUDFLARE_ACCOUNT_ID: "dfd80000000000000000000000000000",
      },
    );
    expect(badAccount.exitCode).not.toBe(0);
    expect(badAccount.output).toContain("mismatch");
  });
});

describe("GitHub workflows & Dependabot policy invariants", () => {
  it("verifies deploy-staging.yml, promote-production.yml, and zero dependabot.yml", () => {
    expect(existsSync(join(REPO_ROOT, ".github", "dependabot.yml"))).toBe(false);

    const stagingYml = readFileSync(
      join(REPO_ROOT, ".github", "workflows", "deploy-staging.yml"),
      "utf8",
    );
    expect(stagingYml).toContain(PINNED_ACCOUNT_ID);
    expect(stagingYml).toContain("WRANGLER_OUTPUT_FILE_DIRECTORY");
    expect(stagingYml).toContain("scripts/deploy-env.mjs --env staging");
    expect(stagingYml).toContain("if: failure()");
    expect(stagingYml).toContain("scripts/rollback-env.mjs --env staging");

    const promoteYml = readFileSync(
      join(REPO_ROOT, ".github", "workflows", "promote-production.yml"),
      "utf8",
    );
    expect(promoteYml).toContain(PINNED_ACCOUNT_ID);
    expect(promoteYml).toContain("^[0-9a-f]{40}$");
    expect(promoteYml).toContain("fetch-depth: 0");
    expect(promoteYml).toContain("git merge-base --is-ancestor");
    expect(promoteYml).toContain("WRANGLER_OUTPUT_FILE_DIRECTORY");
    expect(promoteYml).toContain("scripts/deploy-env.mjs --env production");
    expect(promoteYml).toContain("if: failure()");
    expect(promoteYml).toContain("scripts/rollback-env.mjs --env production");
  });
});
