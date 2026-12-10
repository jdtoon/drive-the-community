import { GLOBE_TOKENS } from "@final-third/design-tokens";
import type { ActiveBandGeometry } from "@final-third/solar-math";
import {
  bandSpanDeg,
  type CenterPoint,
  normalizeLon,
  projectToViewSpace,
  shortestLonDelta,
} from "./projection.js";

/**
 * Pure per-pixel shading of the globe disc: night shadow, faint daylight, and a
 * golden glow over the last third of the night that brightens toward Fajr.
 */

const DEG = 180 / Math.PI;
const NIGHT_ALPHA = 0.45;
const DAY_ALPHA = 0.1;
const GLOW_ALPHA = 0.315;
/** In summer latitudes the Fajr rule switches near 48°, so the edge jumps. Hold it before that. */
const SUMMER_HOLD_LAT = 45;

export interface GlowRow {
  readonly westLon: number;
  readonly spanDeg: number;
}

function smoothstep(from: number, to: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/** West edge and width of the last third at each whole latitude, index 0 = -90°. */
export function buildGlowRows(band: ActiveBandGeometry): GlowRow[] {
  const curve = [...band.meridianCurve].sort((a, b) => a.lat - b.lat);
  const first = curve[0];
  const last = curve[curve.length - 1];
  if (first === undefined || last === undefined) return [];
  const summerIsSouth = band.subsolarLat < 0;
  const minLat = summerIsSouth ? Math.max(first.lat, -SUMMER_HOLD_LAT) : first.lat;
  const maxLat = summerIsSouth ? last.lat : Math.min(last.lat, SUMMER_HOLD_LAT);

  const rows: GlowRow[] = [];
  for (let rowLat = -90; rowLat <= 90; rowLat += 1) {
    const lat = Math.max(minLat, Math.min(maxLat, rowLat));
    const upperIndex = Math.max(
      1,
      curve.findIndex((p) => p.lat >= lat),
    );
    const upper = curve[upperIndex] ?? last;
    const lower = curve[upperIndex - 1] ?? first;
    const t = upper.lat === lower.lat ? 0 : (lat - lower.lat) / (upper.lat - lower.lat);
    const lowerSpan = bandSpanDeg(lower.westLon, lower.eastLon);
    const upperSpan = bandSpanDeg(upper.westLon, upper.eastLon);
    rows.push({
      westLon: normalizeLon(lower.westLon + shortestLonDelta(lower.westLon, upper.westLon) * t),
      spanDeg: lowerSpan + (upperSpan - lowerSpan) * t,
    });
  }
  return rows;
}

/** Glow strength in [0, 1]; fades at both edges and toward the poles. */
export function glowIntensity(lat: number, lon: number, rows: readonly GlowRow[]): number {
  const row = rows[Math.round(lat) + 90];
  if (row === undefined || row.spanDeg <= 0) return 0;
  const { westLon, spanDeg } = row;
  // 0 at the start of the last third, 1 at Fajr.
  const progress = shortestLonDelta(westLon + spanDeg / 2, lon) / spanDeg + 0.5;
  const acrossBand = smoothstep(-0.1, 0.95, progress) * (1 - smoothstep(0.95, 1.3, progress));
  return acrossBand * (1 - smoothstep(26, 58, Math.abs(lat)));
}

/** Fills a `size`×`size` RGBA buffer covering the globe disc's bounding square. */
export function rasterizeNightShade(
  out: Uint8ClampedArray,
  size: number,
  band: ActiveBandGeometry,
  rows: readonly GlowRow[],
  center: CenterPoint,
): void {
  const sun = projectToViewSpace(band.subsolarLat, band.subsolarLon, center.lon, center.lat);
  const sinLat0 = Math.sin(center.lat / DEG);
  const cosLat0 = Math.cos(center.lat / DEG);
  const { nightShadeRgb, dayLiftRgb, dawnGlowRgb } = GLOBE_TOKENS;

  for (let row = 0; row < size; row += 1) {
    const y = 1 - ((row + 0.5) / size) * 2;
    for (let col = 0; col < size; col += 1) {
      const x = ((col + 0.5) / size) * 2 - 1;
      const z = Math.sqrt(1 - Math.min(x * x + y * y, 0.9999));
      const sinAltitude = sun.x * x + sun.y * y + sun.z * z;

      const nightAlpha = NIGHT_ALPHA * (1 - smoothstep(-0.28, 0.04, sinAltitude));
      const dayAlpha = DAY_ALPHA * smoothstep(0, 0.5, sinAltitude);
      const base = Math.max(nightAlpha, dayAlpha);
      const baseRgb = nightAlpha >= dayAlpha ? nightShadeRgb : dayLiftRgb;

      let glow = 0;
      if (sinAltitude < 0.1) {
        const sinLat = Math.max(-1, Math.min(1, sinLat0 * z + cosLat0 * y));
        const lon = center.lon + Math.atan2(x, cosLat0 * z - sinLat0 * y) * DEG;
        glow =
          GLOW_ALPHA * glowIntensity(Math.asin(sinLat) * DEG, lon, rows) * smoothstep(0, 0.35, z);
      }

      const alpha = glow + base * (1 - glow);
      const glowShare = alpha > 0 ? glow / alpha : 0;
      const i = (row * size + col) * 4;
      out[i] = dawnGlowRgb[0] * glowShare + baseRgb[0] * (1 - glowShare);
      out[i + 1] = dawnGlowRgb[1] * glowShare + baseRgb[1] * (1 - glowShare);
      out[i + 2] = dawnGlowRgb[2] * glowShare + baseRgb[2] * (1 - glowShare);
      out[i + 3] = alpha * 255;
    }
  }
}
