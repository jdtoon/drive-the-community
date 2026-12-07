/**
 * Static gate: verifies root package.json, environments.json, and every workspace
 * package.json share the exact same SemVer version string.
 */
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const rootPkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const expected = rootPkg.version;
const failures = [];

const envPath = path.join(root, "environments.json");
if (fs.existsSync(envPath)) {
  const envCfg = JSON.parse(fs.readFileSync(envPath, "utf8"));
  if (envCfg.version !== expected) {
    failures.push(`environments.json has version "${envCfg.version}", expected "${expected}"`);
  }
}

for (const dir of ["packages", "services", "apps"]) {
  const full = path.join(root, dir);
  if (!fs.existsSync(full)) continue;
  for (const entry of fs.readdirSync(full, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const pkgPath = path.join(full, entry.name, "package.json");
    if (!fs.existsSync(pkgPath)) continue;
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
    if (pkg.version !== expected) {
      failures.push(
        `${dir}/${entry.name}/package.json has version "${pkg.version}", expected "${expected}"`,
      );
    }
  }
}

if (failures.length > 0) {
  console.error(`Version drift detected:\n${failures.map((f) => `  - ${f}`).join("\n")}`);
  process.exit(1);
}

console.log(`check:version-drift OK (all manifests pinned at v${expected})`);
