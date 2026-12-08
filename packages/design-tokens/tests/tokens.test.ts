import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  contrastRatio,
  DIRECTION_B_PALETTE,
  GLOBE_TOKENS,
  MOTION_TOKENS,
  RADIUS_TOKENS,
  relativeLuminance,
  SHARE_CARD_TOKENS,
  TYPOGRAPHY_TOKENS,
} from "../src/index.js";

const TESTS_DIR = dirname(fileURLToPath(import.meta.url));
const PKG_DIR = join(TESTS_DIR, "..");

function collectTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    if (statSync(fullPath).isDirectory()) {
      results.push(...collectTsFiles(fullPath));
    } else if (entry.endsWith(".ts")) {
      results.push(fullPath);
    }
  }
  return results;
}

describe("Direction B locked palette & scale tokens", () => {
  it("matches all locked hex colors from wiki/Design-Direction.md", () => {
    expect(DIRECTION_B_PALETTE).toEqual({
      bgCanvas: "#050507",
      bgElevated: "#0B0C10",
      bgCard: "#111319",
      bgSubtle: "#191C24",
      borderSubtle: "#252936",
      borderInset: "#272C3A",
      borderInteractive: "#6F788C",
      opsSurface: "#22162B",
      fgPrimary: "#F2F4F8",
      fgSecondary: "#B8C0CF",
      fgMuted: "#8F99AD",
      accent: "#DDA082",
      accentSoft: "#B37A60",
      onAccent: "#09080A",
      qiyam: "#74CFAF",
      guidance: "#E8B87D",
      crisis: "#E892A2",
    });

    expect(TYPOGRAPHY_TOKENS.display).toContain("Instrument Serif");
    expect(TYPOGRAPHY_TOKENS.arabic).toContain("Noto Naskh Arabic");
    expect(TYPOGRAPHY_TOKENS.sans).toContain("Inter");
    expect(TYPOGRAPHY_TOKENS.mono).toContain("IBM Plex Mono");

    expect(RADIUS_TOKENS).toEqual({
      card: "6px",
      button: "4px",
      input: "4px",
      chip: "3px",
    });

    expect(MOTION_TOKENS).toEqual({
      ease: "cubic-bezier(0.16, 1, 0.3, 1)",
      durationFastMs: 180,
      durationBaseMs: 320,
    });

    expect(GLOBE_TOKENS.oceanGradient).toEqual(["#141720", "#0A0C11", "#030406"]);
    expect(GLOBE_TOKENS.landDay).toBe("#1A1E29");
    expect(GLOBE_TOKENS.landNight).toBe("#252B3B");
    expect(GLOBE_TOKENS.beaconCore).toBe("#F3D3C3");
    expect(GLOBE_TOKENS.cometStroke).toBe("#E9B399");

    expect(SHARE_CARD_TOKENS.width).toBe(1080);
    expect(SHARE_CARD_TOKENS.height).toBe(1920);
    expect(SHARE_CARD_TOKENS.aspectRatio).toBe("9:16");
  });

  it("satisfies WCAG 2.1 contrast ratios for all 11 pairs in wiki/Design-Direction.md", () => {
    const pairs: ReadonlyArray<{
      readonly name: string;
      readonly fg: string;
      readonly bg: string;
      readonly minRatio: number;
      readonly expectedApprox: number;
    }> = [
      {
        name: "Primary Text / Canvas",
        fg: DIRECTION_B_PALETTE.fgPrimary,
        bg: DIRECTION_B_PALETTE.bgCanvas,
        minRatio: 4.5,
        expectedApprox: 18.49,
      },
      {
        name: "Primary Text / Card",
        fg: DIRECTION_B_PALETTE.fgPrimary,
        bg: DIRECTION_B_PALETTE.bgCard,
        minRatio: 4.5,
        expectedApprox: 16.86,
      },
      {
        name: "Secondary Text / Card",
        fg: DIRECTION_B_PALETTE.fgSecondary,
        bg: DIRECTION_B_PALETTE.bgCard,
        minRatio: 4.5,
        expectedApprox: 10.15,
      },
      {
        name: "Muted Meta / Card",
        fg: DIRECTION_B_PALETTE.fgMuted,
        bg: DIRECTION_B_PALETTE.bgCard,
        minRatio: 4.5,
        expectedApprox: 6.48,
      },
      {
        name: "Muted Meta / Pill",
        fg: DIRECTION_B_PALETTE.fgMuted,
        bg: DIRECTION_B_PALETTE.bgSubtle,
        minRatio: 4.5,
        expectedApprox: 5.94,
      },
      {
        name: "Dawn Copper Accent / Card",
        fg: DIRECTION_B_PALETTE.accent,
        bg: DIRECTION_B_PALETTE.bgCard,
        minRatio: 4.5,
        expectedApprox: 8.33,
      },
      {
        name: "Button Ink / Dawn Copper",
        fg: DIRECTION_B_PALETTE.onAccent,
        bg: DIRECTION_B_PALETTE.accent,
        minRatio: 4.5,
        expectedApprox: 8.97,
      },
      {
        name: "Celadon Qiyam / Card",
        fg: DIRECTION_B_PALETTE.qiyam,
        bg: DIRECTION_B_PALETTE.bgCard,
        minRatio: 4.5,
        expectedApprox: 9.98,
      },
      {
        name: "Amber Guidance / Card",
        fg: DIRECTION_B_PALETTE.guidance,
        bg: DIRECTION_B_PALETTE.bgCard,
        minRatio: 4.5,
        expectedApprox: 10.24,
      },
      {
        name: "Quiet Rose Crisis / Card",
        fg: DIRECTION_B_PALETTE.crisis,
        bg: DIRECTION_B_PALETTE.bgCard,
        minRatio: 4.5,
        expectedApprox: 8.01,
      },
      {
        name: "Interactive Border / Card",
        fg: DIRECTION_B_PALETTE.borderInteractive,
        bg: DIRECTION_B_PALETTE.bgCard,
        minRatio: 3.0,
        expectedApprox: 4.19,
      },
    ];

    expect(pairs).toHaveLength(11);
    for (const pair of pairs) {
      const ratio = contrastRatio(pair.fg, pair.bg);
      expect(ratio, pair.name).toBeGreaterThanOrEqual(pair.minRatio);
      expect(ratio, pair.name).toBeCloseTo(pair.expectedApprox, 1);
    }

    expect(relativeLuminance("#000000")).toBe(0);
    expect(relativeLuminance("#FFFFFF")).toBe(1);
    expect(() => relativeLuminance("not-hex")).toThrow(RangeError);
  });
});

describe("tokens.css and fonts.css contracts", () => {
  it("defines every CSS custom property and prefers-reduced-motion fallback in tokens.css", () => {
    const css = readFileSync(join(PKG_DIR, "tokens.css"), "utf8");

    const expectedCssVars: ReadonlyArray<[string, string]> = [
      ["--bg-canvas", DIRECTION_B_PALETTE.bgCanvas],
      ["--bg-elevated", DIRECTION_B_PALETTE.bgElevated],
      ["--bg-card", DIRECTION_B_PALETTE.bgCard],
      ["--bg-subtle", DIRECTION_B_PALETTE.bgSubtle],
      ["--border-subtle", DIRECTION_B_PALETTE.borderSubtle],
      ["--border-inset", DIRECTION_B_PALETTE.borderInset],
      ["--border-interactive", DIRECTION_B_PALETTE.borderInteractive],
      ["--ops-surface", DIRECTION_B_PALETTE.opsSurface],
      ["--fg-primary", DIRECTION_B_PALETTE.fgPrimary],
      ["--fg-secondary", DIRECTION_B_PALETTE.fgSecondary],
      ["--fg-muted", DIRECTION_B_PALETTE.fgMuted],
      ["--accent", DIRECTION_B_PALETTE.accent],
      ["--accent-soft", DIRECTION_B_PALETTE.accentSoft],
      ["--on-accent", DIRECTION_B_PALETTE.onAccent],
      ["--qiyam", DIRECTION_B_PALETTE.qiyam],
      ["--guidance", DIRECTION_B_PALETTE.guidance],
      ["--crisis", DIRECTION_B_PALETTE.crisis],
    ];

    for (const [cssVar, hex] of expectedCssVars) {
      const re = new RegExp(`${cssVar}:\\s*${hex}\\b`, "i");
      expect(css, `${cssVar} -> ${hex}`).toMatch(re);
    }

    for (const token of [
      "--font-display",
      "--font-arabic",
      "--font-sans",
      "--font-mono",
      "--radius-card",
      "--radius-button",
      "--radius-input",
      "--radius-chip",
      "--motion-ease",
      "--motion-duration-fast",
      "--motion-duration-base",
      "--focus-ring-width",
      "--focus-ring-offset",
      "--focus-ring-color",
    ]) {
      expect(css).toContain(`${token}:`);
    }

    expect(css).toMatch(/@media\s*\(\s*prefers-reduced-motion:\s*reduce\s*\)/);
    expect(css).toContain("--motion-duration-fast: 0ms");
    expect(css).toContain("--motion-duration-base: 0ms");
  });

  it("imports only local @fontsource packages in fonts.css with zero external CDN links", () => {
    const fontsCss = readFileSync(join(PKG_DIR, "fonts.css"), "utf8");

    expect(fontsCss).not.toMatch(/https?:\/\//i);
    expect(fontsCss).not.toContain("fonts.googleapis.com");
    expect(fontsCss).toContain("@fontsource/instrument-serif");
    expect(fontsCss).toContain("@fontsource-variable/noto-naskh-arabic");
    expect(fontsCss).toContain("@fontsource-variable/inter");
    expect(fontsCss).toContain("@fontsource/ibm-plex-mono");
  });
});

describe("@final-third/design-tokens purity invariants", () => {
  it("contains zero Date.now(), new Date(), Math.random(), or fetch() calls in src/**", () => {
    const files = collectTsFiles(join(PKG_DIR, "src"));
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
