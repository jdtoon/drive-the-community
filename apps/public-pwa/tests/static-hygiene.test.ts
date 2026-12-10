import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function collectSourceFiles(dir: string, exts: ReadonlySet<string>): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (
      entry.name === "node_modules" ||
      entry.name === ".svelte-kit" ||
      entry.name === ".wrangler" ||
      entry.name === "dist" ||
      entry.name === "build"
    ) {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectSourceFiles(full, exts));
    } else if (exts.has(path.extname(entry.name).toLowerCase())) {
      results.push(full);
    }
  }
  return results;
}

describe("globe static hygiene & invariants", () => {
  const appRoot = path.resolve(import.meta.dirname, "..");
  const globeDir = path.resolve(appRoot, "../../packages/globe/src");

  it("keeps globe math 100% pure (no clocks, random, or DOM globals)", () => {
    const forbidden = [
      /\bDate\.now\b/,
      /\bnew\s+Date\b/,
      /\bperformance\.now\b/,
      /\bMath\.random\b/,
      /\bwindow\b/,
      /\bdocument\b/,
      /\bgetComputedStyle\b/,
      /\bCanvasRenderingContext2D\b/,
    ];
    for (const file of ["projection.ts", "landmasses.ts", "night-shade.ts"]) {
      const content = readFileSync(path.join(globeDir, file), "utf8");
      for (const pattern of forbidden) {
        expect(pattern.test(content), `${file} matched forbidden pattern ${pattern}`).toBe(false);
      }
    }
  });

  it("contains zero external http:// or https:// tile/fetch URLs in the globe code", () => {
    const globeFiles = [globeDir, path.join(appRoot, "src", "lib", "globe")].flatMap((dir) =>
      collectSourceFiles(dir, new Set([".ts", ".svelte", ".js", ".mjs"])),
    );
    for (const file of globeFiles) {
      const content = readFileSync(file, "utf8");
      expect(/https?:\/\//i.test(content), `${file} contains an external URL`).toBe(false);
    }
  });

  it("keeps every file in apps/public-pwa/src/ and apps/public-pwa/tests/ <= 600 lines", () => {
    const exts = new Set([".ts", ".tsx", ".js", ".mjs", ".svelte", ".css"]);
    const files = [
      ...collectSourceFiles(path.join(appRoot, "src"), exts),
      ...collectSourceFiles(path.join(appRoot, "tests"), exts),
    ];
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const lineCount = readFileSync(file, "utf8").split(/\r?\n/).length;
      expect(
        lineCount,
        `${path.relative(appRoot, file)} has ${lineCount} lines`,
      ).toBeLessThanOrEqual(600);
    }
  });

  it("contains zero raw hex color literals in apps/public-pwa/src/", () => {
    const exts = new Set([".ts", ".tsx", ".js", ".mjs", ".svelte", ".css"]);
    const srcFiles = collectSourceFiles(path.join(appRoot, "src"), exts);
    const rawHexRe =
      /(?<![A-Za-z0-9_$-])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})(?![A-Za-z0-9_-])/;

    for (const file of srcFiles) {
      const content = readFileSync(file, "utf8");
      // Strip block and line comments before checking
      const withoutComments = content.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
      expect(
        rawHexRe.test(withoutComments),
        `${path.relative(appRoot, file)} contains raw hex color literal`,
      ).toBe(false);
    }
  });
});
