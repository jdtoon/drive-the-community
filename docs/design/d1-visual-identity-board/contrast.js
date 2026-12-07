/**
 * Pure functional WCAG 2.1 luminance and contrast ratio calculations.
 * Used both by the interactive comparison board and automated verification.
 */

/**
 * Parse a 6-digit hex colour (#RRGGBB) into normalized RGB [0..255].
 * @param {string} hex
 * @returns {[number, number, number]}
 */
export function parseHex(hex) {
  const clean = hex.replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    throw new Error(`Expected 6-digit hex colour, received: ${hex}`);
  }
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ];
}

/**
 * Compute WCAG 2.1 relative luminance for a hex colour.
 * @param {string} hex
 * @returns {number}
 */
export function relativeLuminance(hex) {
  const [r, g, b] = parseHex(hex).map((channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Compute WCAG 2.1 contrast ratio between two hex colours (1.0 to 21.0).
 * @param {string} fgHex
 * @param {string} bgHex
 * @returns {number}
 */
export function contrastRatio(fgHex, bgHex) {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Audit all required foreground/background pairs for a visual direction.
 * @param {{ id: string, palette: Record<string, string> }} direction
 */
export function auditDirectionContrast(direction) {
  const p = direction.palette;
  const checks = [
    { label: "Primary Text / Canvas", fg: p.textPrimary, bg: p.canvas, min: 4.5, kind: "text" },
    { label: "Primary Text / Card", fg: p.textPrimary, bg: p.surfaceCard, min: 4.5, kind: "text" },
    {
      label: "Secondary Text / Card",
      fg: p.textSecondary,
      bg: p.surfaceCard,
      min: 4.5,
      kind: "text",
    },
    { label: "Muted Meta / Card", fg: p.textMuted, bg: p.surfaceCard, min: 4.5, kind: "text" },
    { label: "Muted Meta / Pill", fg: p.textMuted, bg: p.surfaceSubtle, min: 4.5, kind: "text" },
    { label: "Primary Accent / Card", fg: p.accent, bg: p.surfaceCard, min: 4.5, kind: "text" },
    { label: "Button Ink / Accent", fg: p.onAccent, bg: p.accent, min: 4.5, kind: "text" },
    { label: "Qiyam Emerald / Card", fg: p.qiyam, bg: p.surfaceCard, min: 4.5, kind: "text" },
    { label: "Adab Guidance / Card", fg: p.guidance, bg: p.surfaceCard, min: 4.5, kind: "text" },
    { label: "Crisis Rose / Card", fg: p.crisis, bg: p.surfaceCard, min: 4.5, kind: "text" },
    {
      label: "Interactive Border / Card",
      fg: p.borderInteractive,
      bg: p.surfaceCard,
      min: 3.0,
      kind: "ui",
    },
  ];

  return checks.map((check) => {
    const ratio = contrastRatio(check.fg, check.bg);
    const rounded = Math.round(ratio * 100) / 100;
    const passAA = ratio >= check.min;
    const passAAA = check.kind === "text" ? ratio >= 7.0 : ratio >= 4.5;
    return { ...check, ratio: rounded, passAA, passAAA };
  });
}
