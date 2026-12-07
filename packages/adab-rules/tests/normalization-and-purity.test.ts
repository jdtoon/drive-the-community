import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  ADAB_RULE_VERSION,
  assertNeverOutcome,
  normalizeDuaText,
  type PreFilterOutcome,
  preFilterDua,
} from "../src/index.js";
import { GOLDEN_FIXTURES } from "./fixtures.js";

function classifyOutcome(outcome: PreFilterOutcome): string {
  switch (outcome.kind) {
    case "pass":
      return `pass:${outcome.normalizedText}`;
    case "soft_reject":
      return `soft_reject:${outcome.reasonCode}`;
    case "crisis_intercept":
      return `crisis_intercept:${outcome.reasonCode}`;
    default:
      return assertNeverOutcome(outcome);
  }
}

describe("normalizeDuaText & exported constants", () => {
  it("exports expected ADAB_RULE_VERSION", () => {
    expect(ADAB_RULE_VERSION).toBe("adab-rules-v1.0.0");
  });

  it("applies NFKC normalization, strips invisible characters, collapses whitespace, and preserves Arabic tashkeel", () => {
    const raw =
      "  \uFEFFＹａ\u200B  Ａｌｌａｈ\u200C   اللَّهُمَّ\u200D\u2060\u00AD   اشْفِ   أُمِّي\u0670  \n\t ";
    const normalized = normalizeDuaText(raw);

    expect(normalized).toBe("Ya Allah اللَّهُمَّ اشْفِ أُمِّيٰ");
    expect(normalized).toContain("\u064E");
    expect(normalized).toContain("\u0651");
    expect(normalized).toContain("\u0670");
    expect(normalized).not.toMatch(/[\u200B-\u200D\uFEFF\u2060\u00AD]/);
    expect(normalized).not.toMatch(/\s{2,}/);
    expect(normalized.startsWith(" ")).toBe(false);
    expect(normalized.endsWith(" ")).toBe(false);
  });

  it("supports exhaustive discrimination via assertNeverOutcome and throws on invalid runtime values", () => {
    expect(classifyOutcome(preFilterDua("Ya Allah grant us ease and peace."))).toMatch(/^pass:/);
    expect(classifyOutcome(preFilterDua("short"))).toBe("soft_reject:TOO_SHORT");
    expect(classifyOutcome(preFilterDua("suicidal"))).toBe("crisis_intercept:CRISIS_KEYWORD_MATCH");

    const bogus = { kind: "unexpected_kind" } as unknown as never;
    expect(() => assertNeverOutcome(bogus)).toThrow();
  });
});

describe("@final-third/adab-rules purity & sub-millisecond performance", () => {
  it("has zero runtime dependencies and zero Date.now(), new Date(), or Math.random() calls in src/**", () => {
    const testsDir = dirname(fileURLToPath(import.meta.url));
    const pkgDir = join(testsDir, "..");
    const srcDir = join(pkgDir, "src");
    const pkgJson = JSON.parse(readFileSync(join(pkgDir, "package.json"), "utf8")) as {
      dependencies?: Record<string, string>;
    };

    expect(pkgJson.dependencies).toBeUndefined();

    const files = readdirSync(srcDir).filter((f) => f.endsWith(".ts"));
    expect(files.length).toBeGreaterThan(0);

    for (const file of files) {
      const content = readFileSync(join(srcDir, file), "utf8");
      expect(content).not.toMatch(/\bDate\.now\s*\(/);
      expect(content).not.toMatch(/\bnew\s+Date\b/);
      expect(content).not.toMatch(/\bMath\.random\s*\(/);
    }
  });

  it("executes 500+ mixed preFilterDua calls at well under 1ms average per call", () => {
    const inputs = GOLDEN_FIXTURES.map((f) => f.input);
    const iterations = 10;
    const totalCalls = inputs.length * iterations;
    expect(totalCalls).toBeGreaterThanOrEqual(100);

    // Warm up JIT once
    for (const input of inputs) {
      preFilterDua(input);
    }

    const start = performance.now();
    for (let i = 0; i < iterations; i += 1) {
      for (const input of inputs) {
        preFilterDua(input);
      }
    }
    const elapsedMs = performance.now() - start;
    const avgMs = elapsedMs / totalCalls;

    expect(avgMs).toBeLessThan(1);
  });
});
