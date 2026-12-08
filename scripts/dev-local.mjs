/**
 * Boots the local Cloudflare Workers gateway stack (`public-gateway` on :8787 and
 * `ops-gateway` on :8788) sharing `.wrangler/state` persistence, and attaches any
 * present internal service wrangler configs for local Service-Binding RPC.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const wranglerBin = path.join(root, "node_modules", "wrangler", "bin", "wrangler.js");
const persistDir = path.join(root, ".wrangler", "state");

const SERVICE_CONFIGS = [
  "services/dua-service/wrangler.jsonc",
  "services/guardian-service/wrangler.jsonc",
  "services/night-hub-service/wrangler.jsonc",
  "services/content-service/wrangler.jsonc",
];

const OPS_SERVICE_CONFIGS = [
  "services/dua-service/wrangler.jsonc",
  "services/guardian-service/wrangler.jsonc",
];

function existingConfigs(candidates) {
  return candidates.filter((relPath) => fs.existsSync(path.join(root, relPath)));
}

const LOCAL_WORKERD_COMPAT_DATE = "2026-07-29";

function buildWranglerArgs(primaryConfig, auxConfigs, port) {
  const args = [wranglerBin, "dev", "-c", primaryConfig];
  for (const aux of auxConfigs) {
    args.push("-c", aux);
  }
  args.push(
    "--port",
    String(port),
    "--persist-to",
    persistDir,
    "--compatibility-date",
    LOCAL_WORKERD_COMPAT_DATE,
  );
  return args;
}

if (!fs.existsSync(wranglerBin)) {
  console.error(`Wrangler CLI not found at ${wranglerBin}. Run "pnpm install" first.`);
  process.exit(1);
}

const publicAux = existingConfigs(SERVICE_CONFIGS);
const opsAux = existingConfigs(OPS_SERVICE_CONFIGS);

console.log("[dev-local] Starting public-gateway on http://127.0.0.1:8787");
console.log("[dev-local] Starting ops-gateway on http://127.0.0.1:8788");
if (publicAux.length > 0) {
  console.log(`[dev-local] Attached service configs: ${publicAux.join(", ")}`);
} else {
  console.log("[dev-local] No internal *-service configs found yet; running gateways standalone.");
}

const children = [
  spawn(
    process.execPath,
    buildWranglerArgs("services/public-gateway/wrangler.jsonc", publicAux, 8787),
    {
      cwd: root,
      stdio: "inherit",
    },
  ),
  spawn(process.execPath, buildWranglerArgs("services/ops-gateway/wrangler.jsonc", opsAux, 8788), {
    cwd: root,
    stdio: "inherit",
  }),
];

let shuttingDown = false;

function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n[dev-local] Received ${signal}; terminating local Workers...`);
  for (const child of children) {
    if (!child.killed) {
      child.kill(signal);
    }
  }
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

let exitCode = 0;
let remaining = children.length;

for (const child of children) {
  child.on("exit", (code, signal) => {
    if (!shuttingDown && code !== 0 && code !== null) {
      exitCode = code;
      shutdown("SIGTERM");
    } else if (!shuttingDown && signal) {
      exitCode = 1;
      shutdown("SIGTERM");
    }
    remaining -= 1;
    if (remaining <= 0) {
      process.exit(exitCode);
    }
  });
}
