/**
 * Utility: bumps SemVer across root package.json, environments.json, and all
 * workspace manifests cleanly in one atomic step.
 * Usage: pnpm release:version 0.2.0
 */
import fs from "node:fs";
import path from "node:path";

const nextVersion = process.argv[2];
if (!nextVersion || !/^\d+\.\d+\.\d+(-[a-zA-Z0-9.-]+)?$/.test(nextVersion)) {
  console.error("Usage: pnpm release:version <semver>  (e.g. 0.2.0 or 1.0.0-rc.1)");
  process.exit(1);
}

const root = process.cwd();
const targets = [path.join(root, "package.json"), path.join(root, "environments.json")];

for (const dir of ["packages", "services", "apps"]) {
  const full = path.join(root, dir);
  if (!fs.existsSync(full)) continue;
  for (const entry of fs.readdirSync(full, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const pkgPath = path.join(full, entry.name, "package.json");
    if (fs.existsSync(pkgPath)) targets.push(pkgPath);
  }
}

for (const file of targets) {
  const json = JSON.parse(fs.readFileSync(file, "utf8"));
  json.version = nextVersion;
  fs.writeFileSync(file, `${JSON.stringify(json, null, 2)}\n`, "utf8");
}

console.log(
  `Updated ${targets.length} manifests to v${nextVersion}. Remember to update CHANGELOG.md!`,
);
