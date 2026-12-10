/**
 * @final-third/design-tokens
 * Locked Direction B (Obsidian Moonstone & Dawn Copper) constants and WCAG helpers.
 */

export const DIRECTION_B_PALETTE = {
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
} as const;

export type DirectionBColorKey = keyof typeof DIRECTION_B_PALETTE;

export const TYPOGRAPHY_TOKENS = {
  display: '"Instrument Serif", Georgia, serif',
  arabic: '"Noto Naskh Arabic Variable", "Noto Naskh Arabic", serif',
  sans: '"Inter Variable", "Inter", system-ui, sans-serif',
  mono: '"IBM Plex Mono", ui-monospace, monospace',
} as const;

export const RADIUS_TOKENS = {
  card: "6px",
  button: "4px",
  input: "4px",
  chip: "3px",
} as const;

export const MOTION_TOKENS = {
  ease: "cubic-bezier(0.16, 1, 0.3, 1)",
  durationFastMs: 180,
  durationBaseMs: 320,
} as const;

export const GLOBE_TOKENS = {
  oceanGradient: ["#141720", "#0A0C11", "#030406"] as const,
  landDay: "#1A1E29",
  landNight: "#252B3B",
  beaconCore: "#F3D3C3",
  cometStroke: "#E9B399",
  atmosphericHalo: "rgba(201, 215, 236, 0.16)",
  outerReticleRing: "rgba(201, 215, 236, 0.34)",
  graticuleGrid: "rgba(201, 215, 236, 0.11)",
  coastlineStroke: "rgba(201, 215, 236, 0.35)",
  twilightBandCore: "rgba(221, 160, 130, 0.30)",
  twilightBandEdge: "rgba(221, 160, 130, 0.72)",
  /** RGB triples for the per-pixel day/night shade. */
  nightShadeRgb: [2, 4, 12] as const,
  dayLiftRgb: [201, 215, 236] as const,
  dawnGlowRgb: [221, 160, 130] as const,
  beaconHalo: "rgba(221, 160, 130, 0.42)",
  cometGlow: "rgba(221, 160, 130, 0.48)",
  reticleCornerColor: "rgba(221, 160, 130, 0.55)",
} as const;

export const SHARE_CARD_TOKENS = {
  width: 1080,
  height: 1920,
  aspectRatio: "9:16",
  background: DIRECTION_B_PALETTE.bgCanvas,
  cardSurface: DIRECTION_B_PALETTE.bgCard,
  borderColor: DIRECTION_B_PALETTE.borderSubtle,
  accentColor: DIRECTION_B_PALETTE.accent,
  primaryInk: DIRECTION_B_PALETTE.fgPrimary,
  secondaryInk: DIRECTION_B_PALETTE.fgSecondary,
  mutedInk: DIRECTION_B_PALETTE.fgMuted,
} as const;

const HEX_6_RE = /^#([0-9a-fA-F]{6})$/;
const HEX_3_RE = /^#([0-9a-fA-F]{3})$/;

function parseHexRgb(hex: string): readonly [number, number, number] {
  const trimmed = hex.trim();
  const six = HEX_6_RE.exec(trimmed);
  if (six?.[1]) {
    const raw = six[1];
    return [
      Number.parseInt(raw.slice(0, 2), 16),
      Number.parseInt(raw.slice(2, 4), 16),
      Number.parseInt(raw.slice(4, 6), 16),
    ];
  }
  const three = HEX_3_RE.exec(trimmed);
  if (three?.[1]) {
    const raw = three[1];
    return [
      Number.parseInt(`${raw[0]}${raw[0]}`, 16),
      Number.parseInt(`${raw[1]}${raw[1]}`, 16),
      Number.parseInt(`${raw[2]}${raw[2]}`, 16),
    ];
  }
  throw new RangeError(`Expected #RGB or #RRGGBB hex color, got "${hex}"`);
}

function linearizeChannel(channel255: number): number {
  const srgb = channel255 / 255;
  return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

/**
 * Computes WCAG 2.1 relative luminance in [0, 1] for a #RGB or #RRGGBB hex string.
 */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHexRgb(hex);
  return 0.2126 * linearizeChannel(r) + 0.7152 * linearizeChannel(g) + 0.0722 * linearizeChannel(b);
}

/**
 * Computes WCAG 2.1 contrast ratio in [1, 21] between two #RGB or #RRGGBB hex colors.
 */
export function contrastRatio(foregroundHex: string, backgroundHex: string): number {
  const l1 = relativeLuminance(foregroundHex);
  const l2 = relativeLuminance(backgroundHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}
