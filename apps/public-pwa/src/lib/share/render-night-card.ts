import {
  DIRECTION_B_PALETTE,
  GLOBE_TOKENS,
  SHARE_CARD_TOKENS,
  TYPOGRAPHY_TOKENS,
} from "@final-third/design-tokens";

/**
 * Strictly Zero-PII input contract for the 9:16 Shareable Night Card.
 * Intentionally excludes dua text, receipt tokens, user IDs, or exact coordinates.
 */
export interface NightCardInput {
  readonly cityName: string;
  readonly ameenCount: number;
  readonly citiesReached?: readonly string[];
  readonly windowLabel: string;
  readonly fajrCountdownLabel?: string;
  readonly dateLabel: string;
}

export interface SanitizedNightCardData {
  readonly cityName: string;
  readonly ameenCount: number;
  readonly citiesLine: string;
  readonly headline: string;
  readonly windowLabel: string;
  readonly fajrLabel: string;
  readonly dateLabel: string;
}

export function sanitizeNightCardInput(input: NightCardInput): SanitizedNightCardData {
  const safeCount = Number.isFinite(input.ameenCount)
    ? Math.max(0, Math.floor(input.ameenCount))
    : 0;
  const safeCity = input.cityName.trim().slice(0, 40) || "Somewhere on Earth";
  const safeCities = (input.citiesReached ?? [])
    .map((c) => c.trim().slice(0, 32))
    .filter((c) => c.length > 0)
    .slice(0, 4);

  const headline =
    safeCount === 0
      ? "Awake in the quiet third"
      : safeCount === 1
        ? "1 quiet Ameen rising"
        : `${safeCount.toLocaleString("en-US")} quiet Ameens rising`;

  const citiesLine =
    safeCities.length > 0 ? `Across ${safeCities.join(" · ")}` : `${safeCity} horizon`;

  return {
    cityName: safeCity,
    ameenCount: safeCount,
    citiesLine,
    headline,
    windowLabel: input.windowLabel.trim().slice(0, 32) || "LAST THIRD OF THE NIGHT",
    fajrLabel: input.fajrCountdownLabel?.trim().slice(0, 32) || "",
    dateLabel: input.dateLabel.trim().slice(0, 32) || "NIGHT WATCH",
  };
}

export function buildShareFileName(date: Date): string {
  const yyyy = String(date.getUTCFullYear()).padStart(4, "0");
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  return `final-third-night-card-${yyyy}-${mm}-${dd}.png`;
}

function drawReticleCorners(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  arm: number,
): void {
  ctx.save();
  ctx.strokeStyle = GLOBE_TOKENS.reticleCornerColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  // Top-left
  ctx.moveTo(x, y + arm);
  ctx.lineTo(x, y);
  ctx.lineTo(x + arm, y);
  // Top-right
  ctx.moveTo(x + w - arm, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + arm);
  // Bottom-right
  ctx.moveTo(x + w, y + h - arm);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w - arm, y + h);
  // Bottom-left
  ctx.moveTo(x + arm, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + h - arm);
  ctx.stroke();
  ctx.restore();
}

/**
 * Renders the locked 1080×1920 (9:16) Zero-PII Night Milestone Card onto an HTMLCanvasElement.
 */
export function renderNightCardToCanvas(
  canvas: HTMLCanvasElement,
  input: NightCardInput,
): SanitizedNightCardData {
  const data = sanitizeNightCardInput(input);
  const { width, height } = SHARE_CARD_TOKENS;

  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Unable to initialize 2D canvas context for share card.");
  }

  // 1. Pure Obsidian background
  ctx.fillStyle = SHARE_CARD_TOKENS.background;
  ctx.fillRect(0, 0, width, height);

  // 2. Subtle atmospheric radial glow behind astrolabe
  const cx = width / 2;
  const cy = 760;
  const glow = ctx.createRadialGradient(cx, cy, 40, cx, cy, 480);
  glow.addColorStop(0, GLOBE_TOKENS.twilightBandCore);
  glow.addColorStop(0.55, GLOBE_TOKENS.atmosphericHalo);
  glow.addColorStop(1, "rgba(5, 5, 7, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 220, width, 1080);

  // 3. Concentric astrolabe rings & cardinal crosshair ticks
  ctx.save();
  const rings = [380, 310, 220, 128];
  for (let i = 0; i < rings.length; i += 1) {
    const r = rings[i] ?? 220;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = i === 1 ? GLOBE_TOKENS.twilightBandEdge : GLOBE_TOKENS.outerReticleRing;
    ctx.lineWidth = i === 1 ? 3 : 1.5;
    if (i === 2) ctx.setLineDash([6, 10]);
    else ctx.setLineDash([]);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Dawn Copper crescent/arc sweep on primary ring
  ctx.beginPath();
  ctx.arc(cx, cy, 310, -Math.PI * 0.78, -Math.PI * 0.18);
  ctx.strokeStyle = SHARE_CARD_TOKENS.accentColor;
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  ctx.stroke();

  // Cardinal ticks
  ctx.strokeStyle = GLOBE_TOKENS.outerReticleRing;
  ctx.lineWidth = 2;
  const tickInner = 365;
  const tickOuter = 408;
  for (const angle of [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2]) {
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * tickInner, cy + Math.sin(angle) * tickInner);
    ctx.lineTo(cx + Math.cos(angle) * tickOuter, cy + Math.sin(angle) * tickOuter);
    ctx.stroke();
  }

  // Center beacon
  ctx.beginPath();
  ctx.arc(cx, cy, 14, 0, Math.PI * 2);
  ctx.fillStyle = GLOBE_TOKENS.beaconCore;
  ctx.fill();
  ctx.restore();

  // 4. Top header lockup
  ctx.textAlign = "center";
  ctx.fillStyle = SHARE_CARD_TOKENS.accentColor;
  ctx.font = `600 72px ${TYPOGRAPHY_TOKENS.arabic}`;
  ctx.fillText("ثلث", cx, 176);

  ctx.fillStyle = SHARE_CARD_TOKENS.primaryInk;
  ctx.font = `400 54px ${TYPOGRAPHY_TOKENS.display}`;
  ctx.fillText("Thuluth", cx, 246);

  ctx.fillStyle = SHARE_CARD_TOKENS.mutedInk;
  ctx.font = `500 24px ${TYPOGRAPHY_TOKENS.mono}`;
  ctx.fillText(`ZERO-PII NIGHT MILESTONE · ${data.dateLabel.toUpperCase()}`, cx, 296);

  // 5. Focal milestone card (reticle framed)
  const cardX = 88;
  const cardY = 1190;
  const cardW = width - cardX * 2;
  const cardH = 440;

  ctx.fillStyle = SHARE_CARD_TOKENS.cardSurface;
  ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.strokeStyle = SHARE_CARD_TOKENS.borderColor;
  ctx.lineWidth = 2;
  ctx.strokeRect(cardX, cardY, cardW, cardH);
  drawReticleCorners(ctx, cardX, cardY, cardW, cardH, 24);

  ctx.fillStyle = SHARE_CARD_TOKENS.accentColor;
  ctx.font = `500 24px ${TYPOGRAPHY_TOKENS.mono}`;
  ctx.fillText(`${data.cityName.toUpperCase()} · ${data.windowLabel}`, cx, cardY + 72);

  ctx.fillStyle = SHARE_CARD_TOKENS.primaryInk;
  ctx.font = `400 68px ${TYPOGRAPHY_TOKENS.display}`;
  ctx.fillText(data.headline, cx, cardY + 178);

  ctx.fillStyle = SHARE_CARD_TOKENS.secondaryInk;
  ctx.font = `400 32px ${TYPOGRAPHY_TOKENS.sans}`;
  ctx.fillText(data.citiesLine, cx, cardY + 250);

  if (data.fajrLabel) {
    ctx.fillStyle = DIRECTION_B_PALETTE.qiyam;
    ctx.font = `500 26px ${TYPOGRAPHY_TOKENS.mono}`;
    ctx.fillText(data.fajrLabel.toUpperCase(), cx, cardY + 324);
  }

  ctx.fillStyle = SHARE_CARD_TOKENS.mutedInk;
  ctx.font = `400 24px ${TYPOGRAPHY_TOKENS.arabic}`;
  ctx.fillText("وَلَكَ بِمِثْلٍ · And for you the same", cx, cardY + 390);

  // 6. Bottom Zero-PII guarantee footer
  ctx.fillStyle = SHARE_CARD_TOKENS.mutedInk;
  ctx.font = `500 22px ${TYPOGRAPHY_TOKENS.mono}`;
  ctx.fillText("ZERO DUA TEXT · ZERO IDENTITY · BUILT ON-DEVICE", cx, 1780);
  ctx.fillStyle = SHARE_CARD_TOKENS.secondaryInk;
  ctx.font = `400 24px ${TYPOGRAPHY_TOKENS.mono}`;
  ctx.fillText("thefinalthird.app", cx, 1824);

  return data;
}

export async function renderNightCardPngBlob(
  canvas: HTMLCanvasElement,
  input: NightCardInput,
): Promise<Blob> {
  renderNightCardToCanvas(canvas, input);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("Canvas failed to export PNG blob."));
        return;
      }
      resolve(blob);
    }, "image/png");
  });
}
