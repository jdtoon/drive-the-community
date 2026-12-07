/**
 * Static gate: validates that every relative Markdown link inside README.md,
 * AGENTS.md, and wiki/** resolves to an existing file in the repository.
 */
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const mdFiles = [];

function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === ".git") continue;
      walk(full);
    } else if (entry.name.endsWith(".md")) {
      mdFiles.push(full);
    }
  }
}

for (const top of ["README.md", "AGENTS.md", "CHANGELOG.md"]) {
  const p = path.join(root, top);
  if (fs.existsSync(p)) mdFiles.push(p);
}
walk(path.join(root, "wiki"));
walk(path.join(root, ".agents"));

const linkRe = /\[[^\]]*\]\(([^)]+)\)/g;
const broken = [];

for (const file of mdFiles) {
  const content = fs.readFileSync(file, "utf8");
  for (const match of content.matchAll(linkRe)) {
    const rawTarget = (match[1] ?? "").trim();
    if (
      rawTarget.startsWith("http://") ||
      rawTarget.startsWith("https://") ||
      rawTarget.startsWith("mailto:") ||
      rawTarget.startsWith("#")
    ) {
      continue;
    }
    const cleanTarget = rawTarget.split("#")[0].split("?")[0];
    if (!cleanTarget) continue;
    const resolved = path.resolve(path.dirname(file), cleanTarget);
    if (!fs.existsSync(resolved)) {
      broken.push(`${path.relative(root, file)} -> ${rawTarget}`);
    }
  }
}

if (broken.length > 0) {
  console.error(
    `Broken internal documentation links:\n${broken.map((b) => `  - ${b}`).join("\n")}`,
  );
  process.exit(1);
}

console.log(`check:wiki-links OK (${mdFiles.length} markdown files verified)`);
