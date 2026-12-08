/**
 * Ordered Cloudflare deployment orchestrator for staging and production.
 * Strictly pinned to Cloudflare Account 5732073e8e2929e69b8ee7b47b5734fb.
 *
 * Usage:
 *   node ./scripts/deploy-env.mjs --env <staging|production> [--sha <commit>] [--release <semver>] [--dry-run]
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  assertCloudflareCredentials,
  buildDeployPlan,
  buildPlaceholderWorkerSource,
  buildPlaceholderWranglerConfig,
  listExistingWorkerScripts,
  parseDeployArgs,
  sanitizePlaceholderChildEnv,
  verifyGatewayHealth,
} from "./lib/deploy-env-helpers.mjs";

const root = path.resolve(import.meta.dirname, "..");
const wranglerBin = path.join(root, "node_modules", "wrangler", "bin", "wrangler.js");

function loadEnvironmentsConfig() {
  const envFile = path.join(root, "environments.json");
  return JSON.parse(fs.readFileSync(envFile, "utf8"));
}

function pathExists(relPath) {
  return fs.existsSync(path.join(root, relPath));
}

function hasMigrations(relDir) {
  const fullDir = path.join(root, relDir);
  if (!fs.existsSync(fullDir)) return false;
  const entries = fs.readdirSync(fullDir, { withFileTypes: true });
  return entries.some((entry) => entry.isFile() && entry.name.endsWith(".sql"));
}

function runCommand(cmd, args, options = {}) {
  const result = spawnSync(cmd, args, {
    cwd: options.cwd ?? root,
    env: options.env ?? process.env,
    stdio: "inherit",
    shell: options.shell ?? false,
  });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(`Command failed (exit ${result.status}): ${cmd} ${args.join(" ")}`);
  }
}

function deployPlaceholderWorker(scriptName, accountId, compatibilityDate) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "ft-placeholder-"));
  try {
    fs.writeFileSync(path.join(tempDir, "index.mjs"), buildPlaceholderWorkerSource(), "utf8");
    fs.writeFileSync(
      path.join(tempDir, "wrangler.jsonc"),
      buildPlaceholderWranglerConfig(scriptName, accountId, compatibilityDate),
      "utf8",
    );
    const childEnv = sanitizePlaceholderChildEnv(process.env);
    runCommand(process.execPath, [wranglerBin, "deploy", "-c", "wrangler.jsonc"], {
      cwd: tempDir,
      env: childEnv,
    });
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

function logDryRunPlan(plan, args) {
  console.log(`[deploy-env] [dry-run] Environment: ${plan.env}`);
  console.log(`[deploy-env] [dry-run] Account ID: ${plan.accountId}`);
  if (args.sha) console.log(`[deploy-env] [dry-run] Commit SHA: ${args.sha}`);
  if (args.release) console.log(`[deploy-env] [dry-run] Release: ${args.release}`);

  console.log(
    `[deploy-env] [dry-run] Step 1 (Placeholders): check ${plan.placeholders.join(", ")} via Cloudflare API; deploy workers_dev=false stubs only if missing`,
  );
  for (const mig of plan.d1Migrations) {
    console.log(
      `[deploy-env] [dry-run] Step 2 (D1 ${mig.key}): ${mig.dbName} -> ${mig.willApply ? "APPLY" : "SKIP (config/migrations absent)"}`,
    );
  }
  for (const svc of plan.internalServices) {
    console.log(
      `[deploy-env] [dry-run] Step 3 (Service ${svc.name}): ${svc.present ? "DEPLOY" : "SKIP (wrangler.jsonc absent)"}`,
    );
  }
  for (const gw of plan.gateways) {
    console.log(
      `[deploy-env] [dry-run] Step 4 (Gateway ${gw.name} / ${gw.scriptName}): ${gw.present ? "DEPLOY" : "MISSING"}`,
    );
  }
  for (const pwa of plan.pwas) {
    console.log(
      `[deploy-env] [dry-run] Step 5 (PWA ${pwa.name} / ${pwa.scriptName}): ${pwa.present ? "BUILD & DEPLOY" : "SKIP (wrangler.jsonc absent)"}`,
    );
  }
  console.log(
    `[deploy-env] [dry-run] Step 6 (Health): verify ${plan.healthEndpoints.publicHealthUrl}, ${plan.healthEndpoints.opsHealthUrl}, and 401+no-store on ${plan.healthEndpoints.opsAuthCheckUrl}`,
  );
}

async function main() {
  const args = parseDeployArgs(process.argv.slice(2));
  const config = loadEnvironmentsConfig();
  const { accountId, apiToken } = assertCloudflareCredentials(process.env, {
    dryRun: args.dryRun,
    config,
  });
  const plan = buildDeployPlan(config, args.env, { pathExists, hasMigrations });

  if (args.dryRun) {
    logDryRunPlan(plan, args);
    return;
  }

  if (!fs.existsSync(wranglerBin)) {
    throw new Error(`Wrangler CLI not found at ${wranglerBin}. Run "pnpm install" first.`);
  }

  console.log(
    `[deploy-env] Deploying "${plan.env}" on Cloudflare Account ${accountId}${args.sha ? ` (sha=${args.sha})` : ""}${args.release ? ` (release=${args.release})` : ""}`,
  );

  // Step 1: Ensure internal service placeholders exist before gateways bind to them
  console.log("[deploy-env] Step 1: Checking internal service placeholders...");
  const existingScripts = await listExistingWorkerScripts(accountId, apiToken);
  const missingServices = plan.placeholders.filter((name) => !existingScripts.has(name));
  if (missingServices.length === 0) {
    console.log(
      "[deploy-env] All internal service scripts already exist on Cloudflare; skipping placeholders.",
    );
  } else {
    for (const scriptName of missingServices) {
      console.log(
        `[deploy-env] Deploying workers_dev=false placeholder for missing service "${scriptName}"...`,
      );
      deployPlaceholderWorker(scriptName, accountId, config.cloudflare.compatibilityDate);
    }
  }

  // Step 2: Additive D1 migrations (directoryAudit -> emea -> apac -> americas)
  console.log("[deploy-env] Step 2: Running additive D1 migrations...");
  for (const mig of plan.d1Migrations) {
    if (!mig.willApply) {
      console.log(
        `[deploy-env] Skip D1 migration ${mig.key} (${mig.dbName}): ${mig.configPath} or SQL files in ${mig.migrationsDir} not present yet.`,
      );
      continue;
    }
    console.log(`[deploy-env] Applying D1 migrations for ${mig.key} (${mig.dbName})...`);
    runCommand(process.execPath, [
      wranglerBin,
      "d1",
      "migrations",
      "apply",
      mig.dbName,
      "-c",
      mig.configPath,
      "--env",
      plan.env,
      "--remote",
    ]);
  }

  // Step 3: Internal RPC services (present-only)
  console.log("[deploy-env] Step 3: Deploying internal RPC services...");
  for (const svc of plan.internalServices) {
    if (!svc.present) {
      console.log(
        `[deploy-env] Skip internal service ${svc.name}: ${svc.configPath} not present yet.`,
      );
      continue;
    }
    console.log(`[deploy-env] Deploying internal service ${svc.name} (--env ${plan.env})...`);
    runCommand(process.execPath, [wranglerBin, "deploy", "--env", plan.env], {
      cwd: path.join(root, svc.dir),
    });
  }

  // Step 4: Edge gateways
  console.log("[deploy-env] Step 4: Deploying edge gateways...");
  for (const gw of plan.gateways) {
    if (!gw.present) {
      throw new Error(`Required gateway config missing: ${gw.configPath}`);
    }
    console.log(`[deploy-env] Deploying gateway ${gw.name} (${gw.scriptName})...`);
    runCommand(process.execPath, [wranglerBin, "deploy", "--env", plan.env], {
      cwd: path.join(root, gw.dir),
    });
  }

  // Step 5: Static Assets PWAs (present-only)
  console.log("[deploy-env] Step 5: Building & deploying Static Assets PWAs...");
  for (const pwa of plan.pwas) {
    if (!pwa.present) {
      console.log(`[deploy-env] Skip PWA ${pwa.name}: ${pwa.configPath} not present yet.`);
      continue;
    }
    const pwaDir = path.join(root, pwa.dir);
    const pkgPath = path.join(pwaDir, "package.json");
    if (fs.existsSync(pkgPath)) {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
      if (pkg?.scripts?.build) {
        console.log(`[deploy-env] Building PWA ${pwa.name}...`);
        runCommand("pnpm", ["--dir", pwa.dir, "run", "build"], {
          shell: process.platform === "win32",
        });
      }
    }
    console.log(`[deploy-env] Deploying PWA ${pwa.name} (${pwa.scriptName})...`);
    runCommand(process.execPath, [wranglerBin, "deploy", "--env", plan.env], {
      cwd: pwaDir,
    });
  }

  // Step 6: Post-deploy health verification
  console.log(
    "[deploy-env] Step 6: Verifying deployed gateway health & Access fail-closed headers...",
  );
  const verification = await verifyGatewayHealth(plan.healthEndpoints);
  console.log(
    `[deploy-env] Health verification passed: public=${verification.publicHealth.status}, ops=${verification.opsHealth.status}, opsAuthStatus=${verification.opsAuthStatus} (Cache-Control: ${verification.opsAuthCacheControl})`,
  );
}

main().catch((error) => {
  console.error(`[deploy-env] ERROR: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
