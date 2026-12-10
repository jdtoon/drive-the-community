import {
  createNightShadeLayer,
  type GlobeArcEvent,
  type GlobeBeacon,
  renderGlobeFrame,
  resolveGlobePalette,
} from "@final-third/globe";
import { computeActiveFinalThirdBand } from "@final-third/solar-math";

const SPIN_DEG_PER_SEC = 4.8;
const CENTER_LAT = 18;
const BAND_REFRESH_MS = 60_000;

function beacon(id: string, label: string, lat: number, lon: number): GlobeBeacon {
  return { id, label, lat, lon, activeCount: 1 };
}

const MAKKAH = beacon("makkah", "Makkah", 21.42, 39.83);
const ISTANBUL = beacon("istanbul", "Istanbul", 41.01, 28.98);
const CAIRO = beacon("cairo", "Cairo", 30.04, 31.24);
const JOHANNESBURG = beacon("johannesburg", "Johannesburg", -26.2, 28.05);
const LONDON = beacon("london", "London", 51.51, -0.13);
const JAKARTA = beacon("jakarta", "Jakarta", -6.21, 106.85);
const NEW_YORK = beacon("new-york", "New York", 40.71, -74.01);

const HERO_BEACONS: readonly GlobeBeacon[] = [
  MAKKAH,
  ISTANBUL,
  CAIRO,
  JOHANNESBURG,
  LONDON,
  JAKARTA,
  beacon("kuala-lumpur", "Kuala Lumpur", 3.14, 101.69),
  beacon("karachi", "Karachi", 24.86, 67.0),
  NEW_YORK,
  beacon("toronto", "Toronto", 43.65, -79.38),
];

const HERO_ARCS: readonly GlobeArcEvent[] = [
  { kind: "ameen", from: MAKKAH, to: JAKARTA, persistent: true },
  { kind: "dua", from: LONDON, to: MAKKAH, persistent: true },
  { kind: "ameen", from: JOHANNESBURG, to: ISTANBUL, persistent: true },
  { kind: "dua", from: NEW_YORK, to: CAIRO, persistent: true },
];

export function formatLiveBandLabel(now: Date): string {
  const lon = computeActiveFinalThirdBand(now).centerLon;
  const distance = (city: GlobeBeacon): number =>
    Math.abs(((((city.lon - lon + 180) % 360) + 360) % 360) - 180);
  const nearest = HERO_BEACONS.reduce((best, city) =>
    distance(city) < distance(best) ? city : best,
  );
  const degrees = Math.round(Math.abs(lon));
  return `The last third of the night is near ${nearest.label} (${degrees}°${lon >= 0 ? "E" : "W"})`;
}

export function mountHeroGlobe(canvas: HTMLCanvasElement): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const palette = resolveGlobePalette(canvas);
  const shadeLayer = createNightShadeLayer();
  const startMs = performance.now();
  let bandAtMs = Date.now();
  let band = computeActiveFinalThirdBand(new Date(bandAtMs));
  const startLon = band.centerLon;
  let rafId = 0;

  const draw = (frameMs: number): void => {
    const nowMs = Date.now();
    if (nowMs - bandAtMs > BAND_REFRESH_MS) {
      bandAtMs = nowMs;
      band = computeActiveFinalThirdBand(new Date(nowMs));
    }

    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(220, Math.round(rect.width));
    const height = Math.max(220, Math.round(rect.height));
    const pixelWidth = Math.round(width * dpr);
    const pixelHeight = Math.round(height * dpr);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const elapsedMs = Math.max(0, frameMs - startMs);
    renderGlobeFrame(
      ctx,
      width,
      height,
      {
        view: {
          centerLon: reducedMotion ? startLon : startLon + (elapsedMs / 1000) * SPIN_DEG_PER_SEC,
          centerLat: CENTER_LAT,
          radius: Math.min(width, height) * 0.41,
          cx: width / 2,
          cy: height / 2,
        },
        band,
        beacons: HERO_BEACONS,
        arcs: HERO_ARCS,
        nightMode: false,
        reducedMotion,
        elapsedMs,
        nowMs,
        selectedBeaconId: null,
        hoveredBeaconId: null,
      },
      palette,
      shadeLayer,
    );
    if (!reducedMotion) rafId = window.requestAnimationFrame(draw);
  };

  rafId = window.requestAnimationFrame(draw);
  return () => window.cancelAnimationFrame(rafId);
}
