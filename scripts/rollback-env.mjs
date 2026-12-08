/**
 * Rollback orchestrator for Cloudflare Workers deployed on Account 5732073e8e2929e69b8ee7b47b5734fb.
 *
 * Usage:
 *   node ./scripts/rollback-env.mjs --env <staging|production> [--worker <scriptName>] [--version-id <id>] [--all] [--dry-run]
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {
  assertCloudflareCredentials,
  collectDeployedWorkersFromOutputDir,
  getAllEnvWorkerNames,
  isNoPriorVersionRollbackError,
  parseRollbackArgs,
  validateEnvironmentConfig,
} from "./lib/deploy-env-helpers.mjs";

const root = path.resolve(import.meta.dirname, "..");
const wranglerBin = path.join(root, "node_modules", "wrangler", "bin", "wrangler.js");

function loadEnvironmentsConfig() {
  const envFile = path.join(root, "environments.json");
  return JSON.parse(fs.readFileSync(envFile, "utf8"));
}

function resolveTargets(args, envConfig) {
  if (args.worker) {
    return [{ worker: args.worker, versionId: args.versionId }];
  }
  if (args.all) {
    return getAllEnvWorkerNames(envConfig).map((worker) => ({ worker, versionId: null }));
  }
  const outputDir = process.env.WRANGLER_OUTPUT_FILE_DIRECTORY;
  if (outputDir) {
    const deployed = collectDeployedWorkersFromOutputDir(outputDir);
    return deployed.map((worker) => ({ worker, versionId: null }));
  }
  return [];
}

function executeWranglerRollback(worker, versionId, message) {
  const args = [wranglerBin, "rollback"];
  if (versionId) {
    args.push(versionId);
  }
  args.push("--name", worker, "--yes", "--message", message);

  const result = spawnSync(process.execPath, args, {
    cwd: root,
    env: process.env,
    encoding: "utf8",
  });

  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);

  const combined = `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
  return {
    status: result.status ?? 1,
    error: result.error ?? null,
    combined,
  };
}

function main() {
  const args = parseRollbackArgs(process.argv.slice(2));
  const config = loadEnvironmentsConfig();
  const envConfig = validateEnvironmentConfig(config, args.env);
  const { accountId } = assertCloudflareCredentials(process.env, {
    dryRun: args.dryRun,
    config,
  });

  console.log(
    `[rollback-env] Target environment="${args.env}", account="${accountId}"${args.dryRun ? " [dry-run]" : ""}`,
  );
  console.log(
    "[rollback-env] Note: D1 migrations are additive and backward-compatible; D1 schemas are never auto-reverted during Worker rollback.",
  );

  const targets = resolveTargets(args, envConfig);
  if (targets.length === 0) {
    console.log(
      "[rollback-env] No target workers specified or found in WRANGLER_OUTPUT_FILE_DIRECTORY; nothing to roll back.",
    );
    return;
  }

  if (!args.dryRun && !fs.existsSync(wranglerBin)) {
    throw new Error(`Wrangler CLI not found at ${wranglerBin}. Run "pnpm install" first.`);
  }

  const timestamp = new Date().toISOString();
  const message = args.message ?? `rollback ${args.env} ${timestamp}`;
  const failures = [];

  for (const target of targets) {
    if (args.dryRun) {
      const versionPart = target.versionId ? ` ${target.versionId}` : "";
      console.log(
        `[rollback-env] [dry-run] Would execute: wrangler rollback${versionPart} --name ${target.worker} --yes --message "${message}"`,
      );
      continue;
    }

    console.log(
      `[rollback-env] Rolling back "${target.worker}"${target.versionId ? ` to version ${target.versionId}` : ""}...`,
    );
    const res = executeWranglerRollback(target.worker, target.versionId, message);
    if (res.error) {
      failures.push(`${target.worker}: ${res.error.message}`);
      continue;
    }
    if (res.status !== 0) {
      if (isNoPriorVersionRollbackError(res.combined)) {
        console.warn(
          `[rollback-env] WARN: Skipping "${target.worker}" — no prior Worker version exists to roll back to (first deploy).`,
        );
        continue;
      }
      failures.push(`${target.worker}: wrangler rollback exited with code ${res.status}`);
    }
  }

  if (failures.length > 0) {
    throw new Error(`Rollback failed for one or more workers:\n  - ${failures.join("\n  - ")}`);
  }

  console.log(`[rollback-env] Completed cleanly for ${targets.length} target(s).`);
}

try {
  main();
} catch (error) {
  console.error(`[rollback-env] ERROR: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
