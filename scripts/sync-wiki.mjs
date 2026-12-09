/**
 * Deterministic mirror from canonical `wiki/` directory to GitHub Wiki.
 *
 * Usage:
 *   node scripts/sync-wiki.mjs            # Dry-run: transform + verify zero broken links
 *   node scripts/sync-wiki.mjs --push     # Clone wiki repo, mirror pages, commit & push
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_REPO_SLUG = "jdtoon/drive-the-community";
const LINK_RE = /\[([^\]]*)\]\(([^)]+)\)/g;

/**
 * Convert a wiki-relative markdown path (e.g. `ADRs/001-cloudflare-platform.md`)
 * into a flat GitHub Wiki page name (e.g. `ADRs-001-cloudflare-platform`).
 */
export function toWikiPageName(wikiRelPath) {
  const normalized = wikiRelPath.replaceAll("\\", "/").replace(/^\.\//, "");
  return normalized.replace(/\.md$/i, "").replaceAll("/", "-");
}

function walkMarkdownFiles(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === ".git") continue;
      walkMarkdownFiles(full, acc);
    } else if (entry.name.endsWith(".md")) {
      acc.push(full);
    }
  }
  return acc;
}

/**
 * Rewrite relative markdown links in a canonical `wiki/` file so they resolve
 * cleanly on GitHub Wiki (internal wiki pages -> flat wiki page names;
 * repo-relative files outside `wiki/` -> GitHub `blob/main/...` URLs).
 */
export function transformWikiContent({
  content,
  sourceFile,
  repoRoot,
  wikiRoot,
  pageNames,
  repoSlug = DEFAULT_REPO_SLUG,
}) {
  const broken = [];
  const transformed = content.replace(LINK_RE, (fullMatch, label, rawTarget) => {
    const trimmed = rawTarget.trim();
    if (
      trimmed.startsWith("http://") ||
      trimmed.startsWith("https://") ||
      trimmed.startsWith("mailto:") ||
      trimmed.startsWith("#")
    ) {
      return fullMatch;
    }

    const hashIdx = trimmed.indexOf("#");
    const pathPart = hashIdx >= 0 ? trimmed.slice(0, hashIdx) : trimmed;
    const anchor = hashIdx >= 0 ? trimmed.slice(hashIdx) : "";
    const cleanPath = pathPart.split("?")[0];
    if (!cleanPath) return fullMatch;

    const resolved = path.resolve(path.dirname(sourceFile), cleanPath);
    if (!fs.existsSync(resolved)) {
      broken.push(`${path.relative(repoRoot, sourceFile)} -> ${trimmed}`);
      return fullMatch;
    }

    const relToWiki = path.relative(wikiRoot, resolved).replaceAll("\\", "/");
    if (!relToWiki.startsWith("..") && !path.isAbsolute(relToWiki) && relToWiki.endsWith(".md")) {
      const targetPage = toWikiPageName(relToWiki);
      if (!pageNames.has(targetPage)) {
        broken.push(
          `${path.relative(repoRoot, sourceFile)} -> ${trimmed} (missing page ${targetPage})`,
        );
        return fullMatch;
      }
      return `[${label}](./${targetPage}${anchor})`;
    }

    const relToRepo = path.relative(repoRoot, resolved).replaceAll("\\", "/");
    return `[${label}](https://github.com/${repoSlug}/blob/main/${relToRepo}${anchor})`;
  });

  return { content: transformed, broken };
}

/**
 * Build the complete flat GitHub Wiki mirror map (`<PageName>.md` -> content)
 * and verify zero broken links or page-name collisions.
 */
export function buildWikiMirror({
  repoRoot = process.cwd(),
  wikiRoot = path.join(repoRoot, "wiki"),
  repoSlug = DEFAULT_REPO_SLUG,
} = {}) {
  const sourceFiles = walkMarkdownFiles(wikiRoot).sort();
  const pageNames = new Set();
  const collisions = [];

  for (const file of sourceFiles) {
    const rel = path.relative(wikiRoot, file);
    const pageName = toWikiPageName(rel);
    if (pageNames.has(pageName)) {
      collisions.push(`${rel} -> ${pageName}`);
    }
    pageNames.add(pageName);
  }

  if (collisions.length > 0) {
    throw new Error(`Wiki page name collisions:\n${collisions.join("\n")}`);
  }

  const pages = new Map();
  const broken = [];

  for (const file of sourceFiles) {
    const rel = path.relative(wikiRoot, file);
    const pageName = toWikiPageName(rel);
    const raw = fs.readFileSync(file, "utf8");
    const result = transformWikiContent({
      content: raw,
      sourceFile: file,
      repoRoot,
      wikiRoot,
      pageNames,
      repoSlug,
    });
    broken.push(...result.broken);
    pages.set(`${pageName}.md`, result.content);
  }

  return { pages, broken };
}

function runGit(args, cwd) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

function main() {
  const args = new Set(process.argv.slice(2));
  const shouldPush = args.has("--push");
  const repoRoot = process.cwd();
  const repoSlug = process.env.WIKI_REPO_SLUG || DEFAULT_REPO_SLUG;
  const wikiRemote = process.env.WIKI_REMOTE_URL || `https://github.com/${repoSlug}.wiki.git`;

  const { pages, broken } = buildWikiMirror({ repoRoot, repoSlug });
  if (broken.length > 0) {
    console.error(
      `Broken links detected during wiki sync:\n${broken.map((b) => `  - ${b}`).join("\n")}`,
    );
    process.exit(1);
  }

  console.log(`sync-wiki: prepared ${pages.size} pages with 0 broken links.`);

  if (!shouldPush) {
    console.log("sync-wiki: dry-run complete (pass --push to mirror to GitHub Wiki).");
    return;
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "final-third-wiki-"));
  try {
    runGit(["clone", wikiRemote, tmpDir], repoRoot);

    const existingMd = fs
      .readdirSync(tmpDir)
      .filter((name) => name.endsWith(".md") && !name.startsWith("_"));
    for (const file of existingMd) {
      if (!pages.has(file)) {
        fs.unlinkSync(path.join(tmpDir, file));
      }
    }

    for (const [filename, content] of pages.entries()) {
      fs.writeFileSync(path.join(tmpDir, filename), content, "utf8");
    }

    runGit(["add", "-A"], tmpDir);
    const status = runGit(["status", "--porcelain"], tmpDir);
    if (!status) {
      const headSha = runGit(["rev-parse", "--short", "HEAD"], tmpDir);
      console.log(`sync-wiki: GitHub Wiki already up to date (${headSha}).`);
      return;
    }

    const sourceSha = runGit(["rev-parse", "--short", "HEAD"], repoRoot);
    runGit(["commit", "-m", `sync: mirror canonical wiki/ (${sourceSha})`], tmpDir);
    runGit(["push", "origin", "HEAD"], tmpDir);
    const mirroredSha = runGit(["rev-parse", "--short", "HEAD"], tmpDir);
    console.log(`sync-wiki: pushed ${pages.size} pages to GitHub Wiki (commit ${mirroredSha}).`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
