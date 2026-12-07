/**
 * Direction B (Obsidian Moonstone & Dawn Copper) 3D Orthographic Celestial Globe.
 * Zero external dependencies — supports Daytime, 3 AM Night, Empty Beacons, Degraded/Offline,
 * Reduced-Motion, pointer drag, and keyboard ArrowLeft/ArrowRight meridian rotation.
 */

import { SAMPLE_CITIES } from "./copy-data.js";
import { LAND_POLYGONS } from "./land-polygons.js";

const DEG = Math.PI / 180;

const STYLE = {
  oceanInner: "#141720",
  oceanMid: "#0A0C11",
  oceanEdge: "#030406",
  atmosphere: "rgba(201, 215, 236, 0.16)",
  rimStroke: "rgba(201, 215, 236, 0.34)",
  graticule: "rgba(201, 215, 236, 0.11)",
  landFill: "#1A1E29",
  landNightFill: "#252B3B",
  landStroke: "rgba(201, 215, 236, 0.35)",
  bandCore: "rgba(221, 160, 130, 0.30)",
  bandLine: "rgba(221, 160, 130, 0.72)",
  beaconCore: "#F3D3C3",
  beaconHalo: "rgba(221, 160, 130, 0.42)",
  arcColor: "#E9B399",
  arcGlow: "rgba(221, 160, 130, 0.48)",
};

const DEFAULT_ARCS = [
  { from: { lat: 51.5, lon: -0.1 }, to: { lat: 21.4, lon: 39.8 }, phase: 0.08, speed: 0.24 },
  { from: { lat: 40.7, lon: -74.0 }, to: { lat: 30.0, lon: 31.2 }, phase: 0.42, speed: 0.2 },
  { from: { lat: 3.1, lon: 101.7 }, to: { lat: 41.0, lon: 29.0 }, phase: 0.72, speed: 0.26 },
  { from: { lat: -33.9, lon: 18.4 }, to: { lat: 21.4, lon: 39.8 }, phase: 0.24, speed: 0.22 },
];

function projectPoint(latDeg, lonDeg, rotLonRad, rotLatRad) {
  const lat = latDeg * DEG;
  const lon = lonDeg * DEG - rotLonRad;
  const cosLat = Math.cos(lat);
  const sinLat = Math.sin(lat);
  const cosLon = Math.cos(lon);
  const sinLon = Math.sin(lon);
  const x = cosLat * sinLon;
  const y0 = sinLat;
  const z0 = cosLat * cosLon;
  const cosTilt = Math.cos(rotLatRad);
  const sinTilt = Math.sin(rotLatRad);
  return { x, y: y0 * cosTilt - z0 * sinTilt, z: y0 * sinTilt + z0 * cosTilt };
}

function greatCirclePoint(from, to, t) {
  const lat1 = from.lat * DEG;
  const lon1 = from.lon * DEG;
  const lat2 = to.lat * DEG;
  const lon2 = to.lon * DEG;
  const v1 = [Math.cos(lat1) * Math.cos(lon1), Math.cos(lat1) * Math.sin(lon1), Math.sin(lat1)];
  const v2 = [Math.cos(lat2) * Math.cos(lon2), Math.cos(lat2) * Math.sin(lon2), Math.sin(lat2)];
  const dot = Math.min(1, Math.max(-1, v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2]));
  const omega = Math.acos(dot);
  if (omega < 0.001) return { lat: from.lat, lon: from.lon };
  const sinO = Math.sin(omega);
  const a = Math.sin((1 - t) * omega) / sinO;
  const b = Math.sin(t * omega) / sinO;
  const x = a * v1[0] + b * v2[0];
  const y = a * v1[1] + b * v2[1];
  const z = a * v1[2] + b * v2[2];
  return { lat: Math.atan2(z, Math.hypot(x, y)) / DEG, lon: Math.atan2(y, x) / DEG };
}

export function createCelestialGlobe(canvas, options = {}) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return { destroy() {}, triggerComet() {} };

  const reducedMotion = Boolean(options.reducedMotion);
  const nightMode = Boolean(options.nightMode);
  const emptyBeacons = Boolean(options.emptyBeacons);
  const degraded = Boolean(options.degraded);
  let rotLon = 34 * DEG;
  let rotLat = 16 * DEG;
  let velLon = 0;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let rafId = 0;
  let destroyed = false;
  const startTime = performance.now();
  const arcs = degraded ? [] : DEFAULT_ARCS.map((a) => ({ ...a }));
  const bandCenterLon = 36;
  const bandHalfWidth = 24;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(180, Math.round(rect.width));
    const height = Math.max(180, Math.round(rect.height));
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { width, height };
  }

  function drawReticleRing(cx, cy, r) {
    ctx.strokeStyle = STYLE.graticule;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = STYLE.rimStroke;
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * (r + 5), cy + Math.sin(angle) * (r + 5));
      ctx.lineTo(cx + Math.cos(angle) * (r + 16), cy + Math.sin(angle) * (r + 16));
      ctx.stroke();
    }
  }

  function drawGraticule(cx, cy, r) {
    ctx.strokeStyle = STYLE.graticule;
    ctx.lineWidth = 0.75;
    for (let lon = -180; lon < 180; lon += 30) {
      ctx.beginPath();
      let started = false;
      for (let lat = -80; lat <= 80; lat += 6) {
        const p = projectPoint(lat, lon, rotLon, rotLat);
        if (p.z > 0) {
          const sx = cx + p.x * r;
          const sy = cy - p.y * r;
          if (!started) {
            ctx.moveTo(sx, sy);
            started = true;
          } else ctx.lineTo(sx, sy);
        } else started = false;
      }
      ctx.stroke();
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      ctx.beginPath();
      let started = false;
      for (let lon = -180; lon <= 180; lon += 6) {
        const p = projectPoint(lat, lon, rotLon, rotLat);
        if (p.z > 0) {
          const sx = cx + p.x * r;
          const sy = cy - p.y * r;
          if (!started) {
            ctx.moveTo(sx, sy);
            started = true;
          } else ctx.lineTo(sx, sy);
        } else started = false;
      }
      ctx.stroke();
    }
  }

  function drawTwilightBand(cx, cy, r) {
    const strips = 10;
    const decSkew = -0.14;
    for (let i = 0; i < strips; i++) {
      const f0 = i / strips;
      const f1 = (i + 1) / strips;
      const lon0 = bandCenterLon - bandHalfWidth + f0 * bandHalfWidth * 2;
      const lon1 = bandCenterLon - bandHalfWidth + f1 * bandHalfWidth * 2;
      const dist = Math.abs((f0 + f1) / 2 - 0.5) * 2;
      const alpha = (1 - dist * dist) * (nightMode ? 0.95 : 0.8);
      ctx.beginPath();
      const fwd = [];
      const back = [];
      for (let lat = -84; lat <= 84; lat += 6) {
        const p0 = projectPoint(lat, lon0 + lat * decSkew, rotLon, rotLat);
        const p1 = projectPoint(lat, lon1 + lat * decSkew, rotLon, rotLat);
        if (p0.z > -0.05 || p1.z > -0.05) {
          fwd.push([cx + p0.x * r, cy - p0.y * r]);
          back.push([cx + p1.x * r, cy - p1.y * r]);
        }
      }
      if (fwd.length < 2) continue;
      ctx.moveTo(fwd[0][0], fwd[0][1]);
      for (let k = 1; k < fwd.length; k++) ctx.lineTo(fwd[k][0], fwd[k][1]);
      for (let k = back.length - 1; k >= 0; k--) ctx.lineTo(back[k][0], back[k][1]);
      ctx.closePath();
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = STYLE.bandCore;
      ctx.fill();
      ctx.restore();
    }
    for (const edge of [-bandHalfWidth, bandHalfWidth]) {
      ctx.beginPath();
      let started = false;
      for (let lat = -84; lat <= 84; lat += 5) {
        const p = projectPoint(lat, bandCenterLon + edge + lat * decSkew, rotLon, rotLat);
        if (p.z > 0.02) {
          const sx = cx + p.x * r;
          const sy = cy - p.y * r;
          if (!started) {
            ctx.moveTo(sx, sy);
            started = true;
          } else ctx.lineTo(sx, sy);
        } else started = false;
      }
      ctx.strokeStyle = STYLE.bandLine;
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
  }

  function drawLandmasses(cx, cy, r) {
    for (const poly of LAND_POLYGONS) {
      const projected = poly.map(([lon, lat]) => projectPoint(lat, lon, rotLon, rotLat));
      if (projected.filter((p) => p.z > 0).length < 2) continue;
      ctx.beginPath();
      for (let i = 0; i < projected.length; i++) {
        const p = projected[i];
        let px = p.x;
        let py = p.y;
        if (p.z < 0) {
          const len = Math.hypot(px, py) || 1;
          px /= len;
          py /= len;
        }
        const sx = cx + px * r;
        const sy = cy - py * r;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.fillStyle = nightMode ? STYLE.landNightFill : STYLE.landFill;
      ctx.fill();
      ctx.strokeStyle = STYLE.landStroke;
      ctx.lineWidth = 0.85;
      ctx.stroke();
    }
  }

  function drawBeacons(cx, cy, r, elapsedSec) {
    if (emptyBeacons) {
      if (nightMode) {
        const p = projectPoint(-26.2, 28.0, rotLon, rotLat);
        if (p.z > 0.06) {
          ctx.fillStyle = STYLE.beaconCore;
          ctx.beginPath();
          ctx.arc(cx + p.x * r, cy - p.y * r, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      return;
    }
    for (let i = 0; i < SAMPLE_CITIES.length; i++) {
      const city = SAMPLE_CITIES[i];
      const p = projectPoint(city.lat, city.lon, rotLon, rotLat);
      if (p.z <= 0.06) continue;
      const sx = cx + p.x * r;
      const sy = cy - p.y * r;
      const pulse = reducedMotion ? 0.5 : (Math.sin(elapsedSec * 2.2 + i * 1.1) + 1) / 2;
      if (city.active) {
        const haloR = 5.5 + pulse * 6.5;
        const grad = ctx.createRadialGradient(sx, sy, 0.5, sx, sy, haloR);
        grad.addColorStop(0, STYLE.beaconHalo);
        grad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(sx, sy, haloR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = STYLE.beaconCore;
        ctx.beginPath();
        ctx.arc(sx, sy, 2.3 + pulse * 0.7, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = STYLE.rimStroke;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawCometArcs(cx, cy, r, elapsedSec) {
    for (let idx = arcs.length - 1; idx >= 0; idx--) {
      const arc = arcs[idx];
      const progress = reducedMotion
        ? 0.68
        : arc.oneShot
          ? (elapsedSec - arc.bornAt) * 0.52
          : (elapsedSec * arc.speed + arc.phase) % 1.35;
      if (arc.oneShot && progress > 1.25) {
        arcs.splice(idx, 1);
        continue;
      }
      if (progress < 0 || progress > 1.18) continue;
      const head = Math.min(1, progress);
      const tail = Math.max(0, head - 0.38);
      const steps = 20;
      const pts = [];
      for (let s = 0; s <= steps; s++) {
        const t = tail + (head - tail) * (s / steps);
        const geo = greatCirclePoint(arc.from, arc.to, t);
        const p = projectPoint(geo.lat, geo.lon, rotLon, rotLat);
        if (p.z < -0.15) continue;
        const lift = 1 + Math.sin(t * Math.PI) * 0.17;
        pts.push({ x: cx + p.x * r * lift, y: cy - p.y * r * lift, alpha: s / steps });
      }
      if (pts.length < 2) continue;
      for (let s = 1; s < pts.length; s++) {
        ctx.strokeStyle = STYLE.arcColor;
        ctx.globalAlpha = pts[s].alpha * 0.85;
        ctx.lineWidth = 0.8 + pts[s].alpha * 1.4;
        ctx.beginPath();
        ctx.moveTo(pts[s - 1].x, pts[s - 1].y);
        ctx.lineTo(pts[s].x, pts[s].y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      const tip = pts[pts.length - 1];
      const glow = ctx.createRadialGradient(tip.x, tip.y, 0.5, tip.x, tip.y, 6);
      glow.addColorStop(0, STYLE.beaconCore);
      glow.addColorStop(0.5, STYLE.arcGlow);
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function render(now) {
    if (destroyed) return;
    const elapsedSec = (now - startTime) / 1000;
    const { width, height } = resize();
    if (!dragging && !reducedMotion) {
      rotLon += 0.0022 + velLon;
      velLon *= 0.93;
    }
    ctx.clearRect(0, 0, width, height);
    const cx = width / 2;
    const cy = height / 2;
    const r = Math.min(width, height) * 0.4;

    const halo = ctx.createRadialGradient(cx, cy, r * 0.88, cx, cy, r * 1.3);
    halo.addColorStop(0, STYLE.atmosphere);
    halo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.3, 0, Math.PI * 2);
    ctx.fill();

    drawReticleRing(cx, cy, r);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    const grad = ctx.createRadialGradient(cx - r * 0.28, cy - r * 0.25, r * 0.08, cx, cy, r * 1.04);
    grad.addColorStop(0, STYLE.oceanInner);
    grad.addColorStop(0.65, STYLE.oceanMid);
    grad.addColorStop(1, STYLE.oceanEdge);
    ctx.fillStyle = grad;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    drawGraticule(cx, cy, r);
    drawLandmasses(cx, cy, r);
    drawTwilightBand(cx, cy, r);
    drawBeacons(cx, cy, r, elapsedSec);
    ctx.restore();

    ctx.strokeStyle = STYLE.rimStroke;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    drawCometArcs(cx, cy, r, elapsedSec);
    if (!reducedMotion) rafId = requestAnimationFrame(render);
  }

  function onPointerDown(e) {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  }
  function onPointerMove(e) {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    rotLon -= dx * 0.0085;
    rotLat = Math.max(-0.55, Math.min(0.65, rotLat + dy * 0.006));
    velLon = -dx * 0.0009;
    if (reducedMotion) render(performance.now());
  }
  function onPointerUp(e) {
    dragging = false;
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
  }
  function onKeyDown(e) {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      rotLon -= 0.14;
      if (reducedMotion) render(performance.now());
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      rotLon += 0.14;
      if (reducedMotion) render(performance.now());
    }
  }

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  canvas.addEventListener("keydown", onKeyDown);
  render(performance.now());

  return {
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("keydown", onKeyDown);
    },
    triggerComet() {
      arcs.push({
        from: { lat: -33.9, lon: 18.4 },
        to: { lat: 30.0, lon: 31.2 },
        oneShot: true,
        bornAt: (performance.now() - startTime) / 1000,
      });
      if (reducedMotion) render(performance.now());
    },
  };
}
