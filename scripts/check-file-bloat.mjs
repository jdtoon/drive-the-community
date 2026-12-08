/**
 * Static gate: enforces the 600-line ceiling on source files under packages/,
 * services/, apps/, and scripts/ to keep modules crisp and single-responsibility.
 */
import fs from "node:fs";
import path from "node:path";

const MAX_LINES = 600;
const EXTENSIONS = new Set([".ts", ".tsx", ".js", ".mjs", ".svelte", ".css"]);
const root = process.cwd();
const violations = [];
let checked = 0;

function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (
      entry.name === "node_modules" ||
      entry.name === ".svelte-kit" ||
      entry.name === ".wrangler" ||
      entry.name === "dist" ||
      entry.name === "build" ||
      entry.name === "worker-configuration.d.ts"
    ) {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else if (EXTENSIONS.has(path.extname(entry.name))) {
      checked++;
      const lines = fs.readFileSync(full, "utf8").split(/\r?\n/).length;
      if (lines > MAX_LINES) {
        violations.push(`${path.relative(root, full)} (${lines} lines > ${MAX_LINES})`);
      }
    }
  }
}

for (const dir of ["packages", "services", "apps", "scripts"]) {
  walk(path.join(root, dir));
}

if (violations.length > 0) {
  console.error(`File bloat ceiling exceeded:\n${violations.map((v) => `  - ${v}`).join("\n")}`);
  process.exit(1);
}

console.log(`check:bloat OK (${checked} source files <= ${MAX_LINES} lines)`);
