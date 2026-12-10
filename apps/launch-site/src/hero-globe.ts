/**
 * Lightweight, zero-dependency 3D orthographic celestial globe preview for the Launch Site hero.
 * Consumes @final-third/design-tokens CSS variables only (zero raw hex) and respects prefers-reduced-motion.
 */

interface CityBeacon {
  readonly name: string;
  readonly lat: number;
  readonly lon: number;
}

const HERO_BEACONS: readonly CityBeacon[] = [
  { name: "Makkah", lat: 21.42, lon: 39.83 },
  { name: "Istanbul", lat: 41.01, lon: 28.98 },
  { name: "Cairo", lat: 30.04, lon: 31.24 },
  { name: "Johannesburg", lat: -26.2, lon: 28.05 },
  { name: "London", lat: 51.51, lon: -0.13 },
  { name: "Jakarta", lat: -6.21, lon: 106.85 },
  { name: "Kuala Lumpur", lat: 3.14, lon: 101.69 },
  { name: "Karachi", lat: 24.86, lon: 67.0 },
  { name: "New York", lat: 40.71, lon: -74.01 },
  { name: "Toronto", lat: 43.65, lon: -79.38 },
];

const HERO_ARCS: readonly (readonly [number, number, "dua" | "ameen"])[] = [
  [0, 5, "ameen"],
  [4, 0, "dua"],
  [3, 1, "ameen"],
  [8, 2, "dua"],
];

const RAD = Math.PI / 180;

function project(
  lat: number,
  lon: number,
  centerLon: number,
  centerLat: number,
  cx: number,
  cy: number,
  r: number,
  alt = 0,
): { x: number; y: number; z: number } {
  const phi = lat * RAD;
  const lam = (lon - centerLon) * RAD;
  const phi0 = centerLat * RAD;
  const cosPhi = Math.cos(phi);
  const vx = cosPhi * Math.sin(lam);
  const vy = Math.cos(phi0) * Math.sin(phi) - Math.sin(phi0) * cosPhi * Math.cos(lam);
  const vz = Math.sin(phi0) * Math.sin(phi) + Math.cos(phi0) * cosPhi * Math.cos(lam);
  const scale = 1 + alt;
  return { x: cx + vx * scale * r, y: cy - vy * scale * r, z: vz * scale };
}

function readVar(styles: CSSStyleDeclaration, name: string): string {
  return styles.getPropertyValue(name).trim();
}

export function computeLiveFinalThirdLon(now: Date): number {
  const utcHours = now.getUTCHours() + now.getUTCMinutes() / 60;
  // Approximate 03:30 local solar time meridian sweeping westward
  const raw = (3.5 - utcHours) * 15;
  return ((((raw + 180) % 360) + 360) % 360) - 180;
}

export function formatLiveBandLabel(now: Date): string {
  const lon = computeLiveFinalThirdLon(now);
  let nearest = HERO_BEACONS[0];
  let bestDiff = 360;
  for (const city of HERO_BEACONS) {
    const diff = Math.abs(((((city.lon - lon + 180) % 360) + 360) % 360) - 180);
    if (diff < bestDiff) {
      bestDiff = diff;
      nearest = city;
    }
  }
  const hemi = lon >= 0 ? `${Math.round(lon)}°E` : `${Math.round(Math.abs(lon))}°W`;
  return `Final Third sweeping near ${nearest?.name ?? "Makkah"} (${hemi})`;
}

export function mountHeroGlobe(canvas: HTMLCanvasElement): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let rafId = 0;
  let centerLon = computeLiveFinalThirdLon(new Date());
  const centerLat = 16;
  let startMs = performance.now();

  const render = (nowMs: number): void => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(220, Math.round(rect.width));
    const height = Math.max(220, Math.round(rect.height));

    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const styles = getComputedStyle(document.documentElement);
    const oceanTop = readVar(styles, "--globe-ocean-top");
    const oceanMid = readVar(styles, "--globe-ocean-mid");
    const oceanEdge = readVar(styles, "--globe-ocean-edge");
    const haloColor = readVar(styles, "--globe-halo");
    const reticleColor = readVar(styles, "--globe-reticle-ring");
    const graticuleColor = readVar(styles, "--globe-graticule");
    const twilightCore = readVar(styles, "--globe-twilight-core");
    const beaconCore = readVar(styles, "--globe-beacon-core");
    const beaconHalo = readVar(styles, "--globe-beacon-halo");
    const duaStroke = readVar(styles, "--globe-comet-stroke");
    const ameenStroke = readVar(styles, "--qiyam");
    const fgPrimary = readVar(styles, "--fg-primary");

    const cx = width / 2;
    const cy = height / 2;
    const r = Math.min(width, height) * 0.41;
    const elapsedSec = (nowMs - startMs) / 1000;
    const lonNow = reducedMotion ? centerLon : centerLon - elapsedSec * 5.2;

    // Outer starfield
    ctx.save();
    ctx.fillStyle = fgPrimary;
    for (let i = 0; i < 20; i += 1) {
      const sx = ((i * 137.5 + 19) % 100) * 0.01 * width;
      const sy = ((i * 73.1 + 11) % 100) * 0.01 * height;
      if (Math.hypot(sx - cx, sy - cy) < r * 1.12) continue;
      ctx.globalAlpha = i % 3 === 0 ? 0.35 : 0.16;
      ctx.beginPath();
      ctx.arc(sx, sy, i % 4 === 0 ? 1.1 : 0.75, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Atmospheric halo
    const halo = ctx.createRadialGradient(cx, cy, r * 0.85, cx, cy, r * 1.32);
    halo.addColorStop(0, haloColor);
    halo.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.32, 0, Math.PI * 2);
    ctx.fill();

    // Outer reticle
    ctx.strokeStyle = graticuleColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 9, 0, Math.PI * 2);
    ctx.stroke();

    // Sphere interior
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();

    const ocean = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r);
    ocean.addColorStop(0, oceanTop);
    ocean.addColorStop(0.65, oceanMid);
    ocean.addColorStop(1, oceanEdge);
    ctx.fillStyle = ocean;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

    // Graticule meridians & parallels
    ctx.strokeStyle = graticuleColor;
    ctx.lineWidth = 0.85;
    for (let lon = -180; lon < 180; lon += 30) {
      ctx.beginPath();
      let started = false;
      for (let lat = -80; lat <= 80; lat += 10) {
        const p = project(lat, lon, lonNow, centerLat, cx, cy, r);
        if (p.z <= 0) {
          started = false;
          continue;
        }
        if (!started) {
          ctx.moveTo(p.x, p.y);
          started = true;
        } else {
          ctx.lineTo(p.x, p.y);
        }
      }
      ctx.stroke();
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      ctx.beginPath();
      let started = false;
      for (let lon = -180; lon <= 180; lon += 10) {
        const p = project(lat, lon, lonNow, centerLat, cx, cy, r);
        if (p.z <= 0) {
          started = false;
          continue;
        }
        if (!started) {
          ctx.moveTo(p.x, p.y);
          started = true;
        } else {
          ctx.lineTo(p.x, p.y);
        }
      }
      ctx.stroke();
    }

    // Golden Final Third twilight band
    const bandCenter = computeLiveFinalThirdLon(new Date());
    ctx.save();
    ctx.fillStyle = twilightCore;
    ctx.globalAlpha = 0.26;
    ctx.beginPath();
    let bandStarted = false;
    const westPts: { x: number; y: number }[] = [];
    const eastPts: { x: number; y: number }[] = [];
    for (let lat = -70; lat <= 70; lat += 10) {
      const pw = project(lat, bandCenter - 22, lonNow, centerLat, cx, cy, r);
      const pe = project(lat, bandCenter + 22, lonNow, centerLat, cx, cy, r);
      if (pw.z > -0.05 || pe.z > -0.05) {
        westPts.push(pw);
        eastPts.push(pe);
      }
    }
    if (westPts.length >= 2) {
      for (const pt of westPts) {
        if (!bandStarted) {
          ctx.moveTo(pt.x, pt.y);
          bandStarted = true;
        } else {
          ctx.lineTo(pt.x, pt.y);
        }
      }
      for (let i = eastPts.length - 1; i >= 0; i -= 1) {
        const pt = eastPts[i];
        if (pt) ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 3D limb darkening
    const limb = ctx.createRadialGradient(cx - r * 0.18, cy - r * 0.18, r * 0.45, cx, cy, r);
    limb.addColorStop(0, "rgba(0, 0, 0, 0)");
    limb.addColorStop(0.75, "rgba(4, 7, 13, 0.2)");
    limb.addColorStop(1, "rgba(2, 4, 9, 0.62)");
    ctx.fillStyle = limb;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

    // City beacons
    for (let i = 0; i < HERO_BEACONS.length; i += 1) {
      const b = HERO_BEACONS[i];
      if (!b) continue;
      const p = project(b.lat, b.lon, lonNow, centerLat, cx, cy, r);
      if (p.z <= 0.08) continue;
      const pulse = reducedMotion ? 0.5 : (Math.sin(elapsedSec * 2.4 + i) + 1) / 2;
      const glow = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, 5 + pulse * 5);
      glow.addColorStop(0, beaconHalo);
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5 + pulse * 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = beaconCore;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.2 + pulse * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Rim border
    ctx.strokeStyle = reticleColor;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    // Elevated comet arcs
    ctx.save();
    ctx.lineCap = "round";
    for (let i = 0; i < HERO_ARCS.length; i += 1) {
      const arc = HERO_ARCS[i];
      if (!arc) continue;
      const a = HERO_BEACONS[arc[0]];
      const b = HERO_BEACONS[arc[1]];
      if (!a || !b) continue;
      const progress = reducedMotion ? 0.72 : (elapsedSec * 0.25 + i * 0.31) % 1.3;
      const head = Math.min(1, progress);
      const tail = Math.max(0, head - 0.36);
      if (head <= tail) continue;

      ctx.strokeStyle = arc[2] === "ameen" ? ameenStroke : duaStroke;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      let started = false;
      for (let s = 0; s <= 16; s += 1) {
        const t = tail + (s / 16) * (head - tail);
        const lat = a.lat + (b.lat - a.lat) * t;
        const lon = a.lon + (b.lon - a.lon) * t;
        const alt = 0.16 * Math.sin(Math.PI * t);
        const p = project(lat, lon, lonNow, centerLat, cx, cy, r, alt);
        if (p.z < -0.1) {
          started = false;
          continue;
        }
        if (!started) {
          ctx.moveTo(p.x, p.y);
          started = true;
        } else {
          ctx.lineTo(p.x, p.y);
        }
      }
      ctx.stroke();
    }
    ctx.restore();

    if (!reducedMotion) {
      rafId = window.requestAnimationFrame(render);
    }
  };

  startMs = performance.now();
  centerLon = computeLiveFinalThirdLon(new Date());
  rafId = window.requestAnimationFrame(render);

  return () => {
    window.cancelAnimationFrame(rafId);
  };
}
