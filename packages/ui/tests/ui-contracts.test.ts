import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  AstrolabeArc,
  Badge,
  BottomSheet,
  Button,
  CategoryChip,
  ModalDialog,
  SurfaceCard,
  ToastRegion,
} from "../src/index.js";

const TESTS_DIR = dirname(fileURLToPath(import.meta.url));
const PKG_DIR = join(TESTS_DIR, "..");
const REPO_ROOT = join(PKG_DIR, "..", "..");
const CHECK_RAW_HEX_SCRIPT = join(REPO_ROOT, "scripts", "check-raw-hex.mjs");

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    if (statSync(fullPath).isDirectory()) {
      results.push(...collectSourceFiles(fullPath));
    } else if (entry.endsWith(".ts") || entry.endsWith(".svelte")) {
      results.push(fullPath);
    }
  }
  return results;
}

function runCheckRawHex(rootDir: string): { exitCode: number; output: string } {
  try {
    const stdout = execFileSync(process.execPath, [CHECK_RAW_HEX_SCRIPT, "--root", rootDir], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { exitCode: 0, output: stdout };
  } catch (err) {
    const execErr = err as { status?: number; stdout?: string; stderr?: string };
    return {
      exitCode: execErr.status ?? 1,
      output: `${execErr.stdout ?? ""}\n${execErr.stderr ?? ""}`,
    };
  }
}

describe("scripts/check-raw-hex.mjs static gate behavior", () => {
  it("passes cleanly on the real workspace UI & showcase sources", () => {
    const res = runCheckRawHex(REPO_ROOT);
    expect(res.exitCode).toBe(0);
    expect(res.output).toContain("check:raw-hex OK");
  });

  it("catches raw hex, CSS var fallbacks, URL-adjacent hex after //, and native alert/confirm/prompt while allowing SVG url(#...)", () => {
    const fixtureRoot = mkdtempSync(join(tmpdir(), "ft-raw-hex-test-"));
    try {
      const uiSrc = join(fixtureRoot, "packages", "ui", "src");
      mkdirSync(uiSrc, { recursive: true });

      // 1. Clean fixture with SVG url(#...) fragment, data: URI, and comment-only hex
      writeFileSync(
        join(uiSrc, "Clean.svelte"),
        `<script lang="ts">
          // Comment mentioning #123456 should be ignored
          const label = "https://example.com/path";
          const svgRef = "url(#arc-gradient)";
          const inlineImg = "data:image/svg+xml;utf8,<svg fill='%23ffffff'/>";
        </script>
        <svg>
          <defs><linearGradient id="arc-gradient" /></defs>
          <circle fill="url(#arc-gradient)" />
        </svg>
        <style>
          /* Comment #ABCDEF ignored */
          .card { color: var(--fg-primary); background: var(--bg-card); }
        </style>`,
        "utf8",
      );
      expect(runCheckRawHex(fixtureRoot).exitCode).toBe(0);

      // 2. Raw hex in .svelte
      writeFileSync(
        join(uiSrc, "BadSvelte.svelte"),
        `<style>.bad { color: #FF00FF; }</style>`,
        "utf8",
      );
      const svelteFail = runCheckRawHex(fixtureRoot);
      expect(svelteFail.exitCode).toBe(1);
      expect(svelteFail.output).toContain("BadSvelte.svelte");
      expect(svelteFail.output).toContain("#FF00FF");
      rmSync(join(uiSrc, "BadSvelte.svelte"));

      // 3. CSS var fallback hex in .css
      writeFileSync(join(uiSrc, "bad.css"), `.bad { color: var(--fg-primary, #FF00FF); }`, "utf8");
      const cssFail = runCheckRawHex(fixtureRoot);
      expect(cssFail.exitCode).toBe(1);
      expect(cssFail.output).toContain("bad.css");
      rmSync(join(uiSrc, "bad.css"));

      // 4. URL string on same line with trailing raw hex in .ts (not treated as // comment!)
      writeFileSync(
        join(uiSrc, "bad.ts"),
        `export const pair = ["https://example.com", "#123456"]; // trailing comment`,
        "utf8",
      );
      const tsFail = runCheckRawHex(fixtureRoot);
      expect(tsFail.exitCode).toBe(1);
      expect(tsFail.output).toContain("bad.ts");
      expect(tsFail.output).toContain("#123456");
      rmSync(join(uiSrc, "bad.ts"));

      // 5. Native alert/confirm/prompt
      writeFileSync(
        join(uiSrc, "dialog.ts"),
        `export function badPrompt() { return window.confirm("Sure?"); }`,
        "utf8",
      );
      const dialogFail = runCheckRawHex(fixtureRoot);
      expect(dialogFail.exitCode).toBe(1);
      expect(dialogFail.output).toContain("[native-dialog]");
    } finally {
      rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });
});

describe("@final-third/ui 8 Svelte 5 primitives & accessibility contracts", () => {
  const expectedPrimitives = [
    "Button",
    "SurfaceCard",
    "BottomSheet",
    "Badge",
    "CategoryChip",
    "ModalDialog",
    "ToastRegion",
    "AstrolabeArc",
  ] as const;

  it("exports all 8 Svelte 5 primitives from packages/ui/src/index.ts", () => {
    const primitives = [
      Button,
      SurfaceCard,
      BottomSheet,
      Badge,
      CategoryChip,
      ModalDialog,
      ToastRegion,
      AstrolabeArc,
    ];
    expect(primitives).toHaveLength(8);
    for (const component of primitives) {
      expect(typeof component).toBe("function");
    }
  });

  it("enforces Svelte 5 syntax, 44px tap targets, ModalDialog focus/Escape ARIA, and ToastRegion aria-live", () => {
    const componentsDir = join(PKG_DIR, "src", "components");

    for (const name of expectedPrimitives) {
      const svelte = readFileSync(join(componentsDir, `${name}.svelte`), "utf8");
      expect(svelte, `${name}.svelte uses Svelte 5 $props`).toContain("$props");
      expect(svelte, `${name}.svelte avoids alert/confirm/prompt`).not.toMatch(
        /\b(window\.)?(alert|confirm|prompt)\s*\(/,
      );
    }

    const buttonSrc = readFileSync(join(componentsDir, "Button.svelte"), "utf8");
    expect(buttonSrc).toContain("min-height: 44px");
    expect(buttonSrc).toContain(":focus-visible");
    expect(buttonSrc).toContain("aria-busy");

    const chipSrc = readFileSync(join(componentsDir, "CategoryChip.svelte"), "utf8");
    expect(chipSrc).toContain("min-height: 44px");
    expect(chipSrc).toContain("aria-pressed");

    const modalSrc = readFileSync(join(componentsDir, "ModalDialog.svelte"), "utf8");
    expect(modalSrc).toContain('role="dialog"');
    expect(modalSrc).toContain('aria-modal="true"');
    expect(modalSrc).toContain("aria-labelledby");
    expect(modalSrc).toContain("Escape");
    expect(modalSrc).toContain("Tab");
    expect(modalSrc).toContain("min-height: 44px");

    const sheetSrc = readFileSync(join(componentsDir, "BottomSheet.svelte"), "utf8");
    expect(sheetSrc).toContain("min-height: 44px");

    const toastSrc = readFileSync(join(componentsDir, "ToastRegion.svelte"), "utf8");
    expect(toastSrc).toContain('aria-live="polite"');
    expect(toastSrc).toContain('aria-atomic="true"');

    const arcSrc = readFileSync(join(componentsDir, "AstrolabeArc.svelte"), "utf8");
    expect(arcSrc).toContain("tabular-nums");
  });

  it("has zero Date.now(), new Date(), Math.random(), or fetch() calls in packages/ui/src/**", () => {
    const files = collectSourceFiles(join(PKG_DIR, "src"));
    expect(files.length).toBeGreaterThan(0);

    for (const file of files) {
      const content = readFileSync(file, "utf8");
      expect(content).not.toMatch(/\bDate\.now\b/);
      expect(content).not.toMatch(/\bnew\s+Date\b/);
      expect(content).not.toMatch(/\bMath\.random\b/);
      expect(content).not.toMatch(/\bfetch\s*\(/);
    }
  });
});
