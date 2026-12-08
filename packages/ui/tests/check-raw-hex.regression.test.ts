import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const TESTS_DIR = dirname(fileURLToPath(import.meta.url));
const PKG_DIR = join(TESTS_DIR, "..");
const REPO_ROOT = join(PKG_DIR, "..", "..");
const CHECK_RAW_HEX_SCRIPT = join(REPO_ROOT, "scripts", "check-raw-hex.mjs");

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

describe("scripts/check-raw-hex.mjs adversarial regression checks", () => {
  it("flags globalThis.alert/confirm/prompt and self.alert native dialog calls", () => {
    const fixtureRoot = mkdtempSync(join(tmpdir(), "ft-raw-hex-reg-dialog-"));
    try {
      const uiSrc = join(fixtureRoot, "packages", "ui", "src");
      mkdirSync(uiSrc, { recursive: true });

      writeFileSync(
        join(uiSrc, "globalDialogs.ts"),
        [
          'export function a() { globalThis.alert("w"); }',
          'export function b() { return globalThis.confirm("y"); }',
          'export function c() { return globalThis.prompt("z"); }',
          'export function d() { self.alert("s"); }',
        ].join("\n"),
        "utf8",
      );

      const res = runCheckRawHex(fixtureRoot);
      expect(res.exitCode).toBe(1);
      expect(res.output).toContain("globalDialogs.ts:1 [native-dialog]");
      expect(res.output).toContain("globalDialogs.ts:2 [native-dialog]");
      expect(res.output).toContain("globalDialogs.ts:3 [native-dialog]");
      expect(res.output).toContain("globalDialogs.ts:4 [native-dialog]");
    } finally {
      rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });

  it("does not treat // outside <script> in .svelte markup or <style> as a line comment that hides raw hex", () => {
    const fixtureRoot = mkdtempSync(join(tmpdir(), "ft-raw-hex-reg-svelte-"));
    try {
      const uiSrc = join(fixtureRoot, "packages", "ui", "src");
      mkdirSync(uiSrc, { recursive: true });

      writeFileSync(
        join(uiSrc, "BypassStyle.svelte"),
        `<style>.a { background: url(//cdn.example.com/bg.png); color: #fff; }</style>`,
        "utf8",
      );
      const styleRes = runCheckRawHex(fixtureRoot);
      expect(styleRes.exitCode).toBe(1);
      expect(styleRes.output).toContain("BypassStyle.svelte");
      expect(styleRes.output).toContain("#fff");
      rmSync(join(uiSrc, "BypassStyle.svelte"));

      writeFileSync(
        join(uiSrc, "BypassMarkup.svelte"),
        `<div>note // see below</div> <div style="color:#112233">hi</div>`,
        "utf8",
      );
      const markupRes = runCheckRawHex(fixtureRoot);
      expect(markupRes.exitCode).toBe(1);
      expect(markupRes.output).toContain("BypassMarkup.svelte");
      expect(markupRes.output).toContain("#112233");
    } finally {
      rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });
});
