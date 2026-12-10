/**
 * Pure, testable helpers for Cloudflare Worker deployment and rollback orchestration.
 * Pinned strictly to Cloudflare Account 5732073e8e2929e69b8ee7b47b5734fb.
 */
import fs from "node:fs";
import path from "node:path";
import { PINNED_ACCOUNT_ID } from "./cloudflare-deploy-api.mjs";

export {
  buildPlaceholderWorkerSource,
  buildPlaceholderWranglerConfig,
  listExistingWorkerScripts,
  PINNED_ACCOUNT_ID,
  pollHealthEndpoint,
  verifyGatewayHealth,
} from "./cloudflare-deploy-api.mjs";

export const VALID_ENVIRONMENTS = ["staging", "production"];
export const D1_MIGRATION_ORDER = ["directoryAudit", "emea", "apac", "americas"];

export const INTERNAL_SERVICE_SPECS = [
  {
    name: "dua-service",
    dir: "services/dua-service",
    configPath: "services/dua-service/wrangler.jsonc",
  },
  {
    name: "guardian-service",
    dir: "services/guardian-service",
    configPath: "services/guardian-service/wrangler.jsonc",
  },
  {
    name: "night-hub-service",
    dir: "services/night-hub-service",
    configPath: "services/night-hub-service/wrangler.jsonc",
  },
  {
    name: "content-service",
    dir: "services/content-service",
    configPath: "services/content-service/wrangler.jsonc",
  },
];

function readFlagValue(argv, index, inlineValue, flagName) {
  if (inlineValue !== undefined) {
    if (inlineValue.length === 0) {
      throw new Error(`Missing value for ${flagName}`);
    }
    return { value: inlineValue, nextIndex: index };
  }
  const next = argv[index + 1];
  if (next === undefined || next.length === 0 || next.startsWith("--")) {
    throw new Error(`Missing value for ${flagName}`);
  }
  return { value: next, nextIndex: index + 1 };
}

/**
 * Parses CLI flags for scripts/deploy-env.mjs:
 * --env <staging|production> [--sha <commit>] [--release <semver>] [--dry-run]
 */
export function parseDeployArgs(argv) {
  let env = null;
  let sha = null;
  let release = null;
  let dryRun = false;

  for (let i = 0; i < argv.length; i += 1) {
    const raw = argv[i];
    if (raw === "--dry-run") {
      dryRun = true;
      continue;
    }

    const eqIdx = raw.indexOf("=");
    const flag = eqIdx === -1 ? raw : raw.slice(0, eqIdx);
    const inlineValue = eqIdx === -1 ? undefined : raw.slice(eqIdx + 1);

    if (flag === "--env") {
      const parsed = readFlagValue(argv, i, inlineValue, "--env");
      env = parsed.value;
      i = parsed.nextIndex;
    } else if (flag === "--sha") {
      const parsed = readFlagValue(argv, i, inlineValue, "--sha");
      sha = parsed.value;
      i = parsed.nextIndex;
    } else if (flag === "--release") {
      const parsed = readFlagValue(argv, i, inlineValue, "--release");
      release = parsed.value;
      i = parsed.nextIndex;
    } else {
      throw new Error(`Unknown deploy flag: ${raw}`);
    }
  }

  if (!env || !VALID_ENVIRONMENTS.includes(env)) {
    throw new Error(
      `Invalid or missing --env "${env ?? ""}". Expected one of: ${VALID_ENVIRONMENTS.join(", ")}.`,
    );
  }

  return { env, sha, release, dryRun };
}

/**
 * Parses CLI flags for scripts/rollback-env.mjs:
 * --env <staging|production> [--worker <scriptName>] [--version-id <id>] [--all] [--dry-run] [--message <msg>]
 */
export function parseRollbackArgs(argv) {
  let env = null;
  let worker = null;
  let versionId = null;
  let all = false;
  let dryRun = false;
  let message = null;

  for (let i = 0; i < argv.length; i += 1) {
    const raw = argv[i];
    if (raw === "--all") {
      all = true;
      continue;
    }
    if (raw === "--dry-run") {
      dryRun = true;
      continue;
    }

    const eqIdx = raw.indexOf("=");
    const flag = eqIdx === -1 ? raw : raw.slice(0, eqIdx);
    const inlineValue = eqIdx === -1 ? undefined : raw.slice(eqIdx + 1);

    if (flag === "--env") {
      const parsed = readFlagValue(argv, i, inlineValue, "--env");
      env = parsed.value;
      i = parsed.nextIndex;
    } else if (flag === "--worker") {
      const parsed = readFlagValue(argv, i, inlineValue, "--worker");
      worker = parsed.value;
      i = parsed.nextIndex;
    } else if (flag === "--version-id") {
      const parsed = readFlagValue(argv, i, inlineValue, "--version-id");
      versionId = parsed.value;
      i = parsed.nextIndex;
    } else if (flag === "--message") {
      const parsed = readFlagValue(argv, i, inlineValue, "--message");
      message = parsed.value;
      i = parsed.nextIndex;
    } else {
      throw new Error(`Unknown rollback flag: ${raw}`);
    }
  }

  if (!env || !VALID_ENVIRONMENTS.includes(env)) {
    throw new Error(
      `Invalid or missing --env "${env ?? ""}". Expected one of: ${VALID_ENVIRONMENTS.join(", ")}.`,
    );
  }

  if (versionId !== null && worker === null) {
    throw new Error("--version-id requires --worker <scriptName>.");
  }

  return { env, worker, versionId, all, dryRun, message };
}

/**
 * Strictly asserts CLOUDFLARE_ACCOUNT_ID === PINNED_ACCOUNT_ID (and optional environments.json parity).
 */
export function assertPinnedAccountId(envMap = process.env, config = null) {
  const actual = envMap?.CLOUDFLARE_ACCOUNT_ID?.trim();
  if (!actual) {
    throw new Error(
      `CLOUDFLARE_ACCOUNT_ID is required and must equal ${PINNED_ACCOUNT_ID}. Refusing to proceed.`,
    );
  }
  if (actual !== PINNED_ACCOUNT_ID) {
    throw new Error(
      `CLOUDFLARE_ACCOUNT_ID mismatch: got "${actual}", expected pinned account "${PINNED_ACCOUNT_ID}".`,
    );
  }
  if (config !== null && config !== undefined) {
    const configAccount = config?.cloudflare?.accountId;
    if (configAccount !== PINNED_ACCOUNT_ID) {
      throw new Error(
        `environments.json cloudflare.accountId mismatch: got "${configAccount ?? ""}", expected "${PINNED_ACCOUNT_ID}".`,
      );
    }
  }
  return PINNED_ACCOUNT_ID;
}

/**
 * Validates pinned account ID and requires CLOUDFLARE_API_TOKEN unless dryRun is true.
 */
export function assertCloudflareCredentials(envMap = process.env, options = {}) {
  const { dryRun = false, config = null } = options;
  const accountId = assertPinnedAccountId(envMap, config);
  const token = envMap?.CLOUDFLARE_API_TOKEN?.trim() || null;
  if (!dryRun && !token) {
    throw new Error("CLOUDFLARE_API_TOKEN is required when not running --dry-run.");
  }
  return { accountId, apiToken: token };
}

/**
 * Validates environments.json structure for the requested environment.
 */
export function validateEnvironmentConfig(config, envName) {
  if (!VALID_ENVIRONMENTS.includes(envName)) {
    throw new Error(
      `Unsupported environment "${envName}". Expected one of: ${VALID_ENVIRONMENTS.join(", ")}.`,
    );
  }
  if (config?.cloudflare?.accountId !== PINNED_ACCOUNT_ID) {
    throw new Error(`environments.json must pin cloudflare.accountId to "${PINNED_ACCOUNT_ID}".`);
  }
  const envConfig = config?.environments?.[envName];
  if (!envConfig || typeof envConfig !== "object") {
    throw new Error(`Missing environments.${envName} block in environments.json.`);
  }
  if (!envConfig.publicGateway || !envConfig.opsGateway) {
    throw new Error(`Missing gateway names in environments.${envName}.`);
  }
  if (!envConfig.publicWorker || !envConfig.opsWorker) {
    throw new Error(`Missing PWA worker names in environments.${envName}.`);
  }
  if (!Array.isArray(envConfig.services) || envConfig.services.length === 0) {
    throw new Error(`Missing services list in environments.${envName}.`);
  }
  if (
    !envConfig.d1?.directoryAudit ||
    !envConfig.d1?.shards?.emea ||
    !envConfig.d1?.shards?.apac ||
    !envConfig.d1?.shards?.americas
  ) {
    throw new Error(`Missing D1 database names in environments.${envName}.d1.`);
  }
  return envConfig;
}

/**
 * Returns deterministic D1 migration descriptors in order:
 * directoryAudit -> emea -> apac -> americas.
 */
export function buildD1MigrationPlan(envConfig) {
  return [
    {
      key: "directoryAudit",
      dbName: envConfig.d1.directoryAudit,
      serviceDir: "services/guardian-service",
      configPath: "services/guardian-service/wrangler.jsonc",
      migrationsDir: "services/guardian-service/migrations",
    },
    {
      key: "emea",
      dbName: envConfig.d1.shards.emea,
      serviceDir: "services/dua-service",
      configPath: "services/dua-service/wrangler.jsonc",
      migrationsDir: "services/dua-service/migrations",
    },
    {
      key: "apac",
      dbName: envConfig.d1.shards.apac,
      serviceDir: "services/dua-service",
      configPath: "services/dua-service/wrangler.jsonc",
      migrationsDir: "services/dua-service/migrations",
    },
    {
      key: "americas",
      dbName: envConfig.d1.shards.americas,
      serviceDir: "services/dua-service",
      configPath: "services/dua-service/wrangler.jsonc",
      migrationsDir: "services/dua-service/migrations",
    },
  ];
}

/**
 * Builds a deterministic, ordered deployment plan from environments.json.
 */
export function buildDeployPlan(config, envName, options = {}) {
  const pathExists = options.pathExists ?? (() => false);
  const hasMigrations = options.hasMigrations ?? (() => false);
  const envConfig = validateEnvironmentConfig(config, envName);

  const d1Migrations = buildD1MigrationPlan(envConfig).map((entry) => ({
    ...entry,
    willApply: Boolean(pathExists(entry.configPath) && hasMigrations(entry.migrationsDir)),
  }));

  const internalServices = INTERNAL_SERVICE_SPECS.map((spec) => ({
    ...spec,
    present: Boolean(pathExists(spec.configPath)),
  }));

  const gateways = [
    {
      name: "public-gateway",
      scriptName: envConfig.publicGateway,
      dir: "services/public-gateway",
      configPath: "services/public-gateway/wrangler.jsonc",
      present: Boolean(pathExists("services/public-gateway/wrangler.jsonc")),
    },
    {
      name: "ops-gateway",
      scriptName: envConfig.opsGateway,
      dir: "services/ops-gateway",
      configPath: "services/ops-gateway/wrangler.jsonc",
      present: Boolean(pathExists("services/ops-gateway/wrangler.jsonc")),
    },
  ];

  const pwas = [
    {
      name: "public-pwa",
      scriptName: envConfig.publicWorker,
      dir: "apps/public-pwa",
      configPath: "apps/public-pwa/wrangler.jsonc",
      present: Boolean(pathExists("apps/public-pwa/wrangler.jsonc")),
    },
    {
      name: "ops-pwa",
      scriptName: envConfig.opsWorker,
      dir: "apps/ops-pwa",
      configPath: "apps/ops-pwa/wrangler.jsonc",
      present: Boolean(pathExists("apps/ops-pwa/wrangler.jsonc")),
    },
    ...(envConfig.launchWorker
      ? [
          {
            name: "launch-site",
            scriptName: envConfig.launchWorker,
            dir: "apps/launch-site",
            configPath: "apps/launch-site/wrangler.jsonc",
            present: Boolean(pathExists("apps/launch-site/wrangler.jsonc")),
          },
        ]
      : []),
  ];

  return {
    env: envName,
    accountId: PINNED_ACCOUNT_ID,
    placeholders: [...envConfig.services],
    d1Migrations,
    internalServices,
    gateways,
    pwas,
    healthEndpoints: {
      publicHealthUrl: `https://${envConfig.publicGateway}.drivethecommunity.workers.dev/health`,
      opsHealthUrl: `https://${envConfig.opsGateway}.drivethecommunity.workers.dev/health`,
      opsAuthCheckUrl: `https://${envConfig.opsGateway}.drivethecommunity.workers.dev/ops/api/queue`,
    },
  };
}

/**
 * Clones env and deletes WRANGLER_OUTPUT_FILE_DIRECTORY & WRANGLER_OUTPUT_FILE_PATH
 * so placeholder deployments are never recorded as rollback targets.
 */
export function sanitizePlaceholderChildEnv(baseEnv) {
  const cloned = { ...baseEnv };
  delete cloned.WRANGLER_OUTPUT_FILE_DIRECTORY;
  delete cloned.WRANGLER_OUTPUT_FILE_PATH;
  return cloned;
}

/**
 * Parses NDJSON contents of a wrangler-output-*.json file and extracts unique
 * worker_name values where type === "deploy", preserving order.
 */
export function parseWranglerOutputNdjson(ndjsonText, options = {}) {
  if (typeof ndjsonText !== "string" || ndjsonText.trim().length === 0) {
    return [];
  }
  const onWarning =
    options.onWarning ??
    ((msg) => {
      console.warn(`[rollback-env] WARN: ${msg}`);
    });
  const seen = new Set();
  const lines = ndjsonText.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;
    let entry;
    try {
      entry = JSON.parse(trimmed);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      onWarning(`Skipping malformed NDJSON line ${i + 1}: ${reason}`);
      continue;
    }
    if (
      entry &&
      entry.type === "deploy" &&
      typeof entry.worker_name === "string" &&
      entry.worker_name.trim().length > 0
    ) {
      seen.add(entry.worker_name.trim());
    }
  }
  return [...seen];
}

/**
 * Collects unique deployed worker names across all wrangler-output-*.json files
 * inside outputDir.
 */
export function collectDeployedWorkersFromOutputDir(outputDir, fsOps = fs) {
  if (!outputDir || !fsOps.existsSync(outputDir)) {
    return [];
  }
  const files = fsOps
    .readdirSync(outputDir)
    .filter((name) => /^wrangler-output-.*\.json$/.test(name))
    .sort();

  const workers = new Set();
  for (const fileName of files) {
    const raw = fsOps.readFileSync(path.join(outputDir, fileName), "utf8");
    for (const workerName of parseWranglerOutputNdjson(raw)) {
      workers.add(workerName);
    }
  }
  return [...workers];
}

/**
 * Returns all worker script names configured for an environment.
 */
export function getAllEnvWorkerNames(envConfig) {
  const names = [
    envConfig.publicWorker,
    envConfig.opsWorker,
    envConfig.launchWorker,
    envConfig.publicGateway,
    envConfig.opsGateway,
    ...(envConfig.services ?? []),
  ];
  return [...new Set(names.filter((n) => typeof n === "string" && n.length > 0))];
}

/**
 * Detects expected first-deploy rollback errors when a worker has no prior version.
 */
export function isNoPriorVersionRollbackError(outputText) {
  if (typeof outputText !== "string") return false;
  return /no previous|no prior|only one version|cannot roll\s*back.*first|no deployment.*to roll\s*back|must have at least 2 versions|cannot rollback to the currently active|could not find (?:a )?stable worker version to rollback to|has no deployments/i.test(
    outputText,
  );
}
