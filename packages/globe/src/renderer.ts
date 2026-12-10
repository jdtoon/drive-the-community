import { DIRECTION_B_PALETTE, GLOBE_TOKENS } from "@final-third/design-tokens";
import type { ActiveBandGeometry } from "@final-third/solar-math";
import { drawSphereShading, drawStarfield } from "./atmosphere.js";
import { LANDMASS_POLYGONS } from "./landmasses.js";
import {
  arcPoint,
  clipPolygonToHemisphere,
  type GeoPoint,
  type GlobeView,
  type ProjectedPoint,
  projectPoint,
} from "./projection.js";
import type { NightShadeLayer } from "./shade-layer.js";

export interface GlobeBeacon {
  readonly id: string;
  readonly label: string;
  readonly lat: number;
  readonly lon: number;
  readonly activeCount: number;
  readonly isUserCity?: boolean;
}

export type GlobeArcKind = "dua" | "ameen";

export interface GlobeArcEvent {
  readonly id?: string;
  readonly kind: GlobeArcKind;
  readonly from: GeoPoint & { readonly label?: string };
  readonly to: GeoPoint & { readonly label?: string };
  readonly createdAtMs?: number;
  readonly durationMs?: number;
  readonly persistent?: boolean;
}

export interface GlobePalette {
  readonly oceanTop: string;
  readonly oceanMid: string;
  readonly oceanEdge: string;
  readonly atmosphericHalo: string;
  readonly outerReticleRing: string;
  readonly graticuleGrid: string;
  readonly landDay: string;
  readonly landNight: string;
  readonly coastlineStroke: string;
  readonly beaconCore: string;
  readonly beaconHalo: string;
  readonly beaconInactive: string;
  readonly duaStroke: string;
  readonly duaGlow: string;
  readonly ameenStroke: string;
  readonly ameenMid: string;
  readonly ameenGlow: string;
  readonly selectedRing: string;
}

export interface GlobeRenderState {
  readonly view: GlobeView;
  readonly band: ActiveBandGeometry;
  readonly beacons: readonly GlobeBeacon[];
  readonly arcs: readonly GlobeArcEvent[];
  readonly nightMode: boolean;
  readonly reducedMotion: boolean;
  readonly elapsedMs: number;
  readonly nowMs: number;
  readonly selectedBeaconId: string | null;
  readonly hoveredBeaconId: string | null;
}

export const BEACON_MIN_Z = 0.06;
export const ARC_MAX_LIFT = 0.17;

function readCssVar(styles: CSSStyleDeclaration | null, name: string, fallback: string): string {
  const value = styles?.getPropertyValue(name).trim() ?? "";
  return value.length > 0 ? value : fallback;
}

export function resolveGlobePalette(element: Element | null): GlobePalette {
  const styles =
    element !== null && typeof getComputedStyle === "function" ? getComputedStyle(element) : null;

  return {
    oceanTop: readCssVar(styles, "--globe-ocean-top", GLOBE_TOKENS.oceanGradient[0]),
    oceanMid: readCssVar(styles, "--globe-ocean-mid", GLOBE_TOKENS.oceanGradient[1]),
    oceanEdge: readCssVar(styles, "--globe-ocean-edge", GLOBE_TOKENS.oceanGradient[2]),
    atmosphericHalo: readCssVar(styles, "--globe-halo", GLOBE_TOKENS.atmosphericHalo),
    outerReticleRing: readCssVar(styles, "--globe-reticle-ring", GLOBE_TOKENS.outerReticleRing),
    graticuleGrid: readCssVar(styles, "--globe-graticule", GLOBE_TOKENS.graticuleGrid),
    landDay: readCssVar(styles, "--globe-land-day", GLOBE_TOKENS.landDay),
    landNight: readCssVar(styles, "--globe-land-night", GLOBE_TOKENS.landNight),
    coastlineStroke: readCssVar(styles, "--globe-coastline", GLOBE_TOKENS.coastlineStroke),
    beaconCore: readCssVar(styles, "--globe-beacon-core", GLOBE_TOKENS.beaconCore),
    beaconHalo: readCssVar(styles, "--globe-beacon-halo", GLOBE_TOKENS.beaconHalo),
    beaconInactive: readCssVar(styles, "--globe-reticle-ring", GLOBE_TOKENS.outerReticleRing),
    duaStroke: readCssVar(styles, "--globe-comet-stroke", GLOBE_TOKENS.cometStroke),
    duaGlow: readCssVar(styles, "--globe-comet-glow", GLOBE_TOKENS.cometGlow),
    ameenStroke: readCssVar(styles, "--qiyam", DIRECTION_B_PALETTE.qiyam),
    ameenMid: readCssVar(styles, "--accent", DIRECTION_B_PALETTE.accent),
    ameenGlow: "rgba(116, 207, 175, 0.45)",
    selectedRing: readCssVar(styles, "--fg-primary", DIRECTION_B_PALETTE.fgPrimary),
  };
}

function drawReticle(ctx: CanvasRenderingContext2D, view: GlobeView, palette: GlobePalette): void {
  const { cx, cy, radius: r } = view;
  ctx.save();
  ctx.strokeStyle = palette.graticuleGrid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 10, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = palette.outerReticleRing;
  ctx.lineWidth = 1;
  const inner = r + 5;
  const outer = r + 16;
  const ticks: readonly [number, number][] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  ctx.beginPath();
  for (const [dx, dy] of ticks) {
    ctx.moveTo(cx + dx * inner, cy + dy * inner);
    ctx.lineTo(cx + dx * outer, cy + dy * outer);
  }
  ctx.stroke();
  ctx.restore();
}

function drawGraticule(
  ctx: CanvasRenderingContext2D,
  view: GlobeView,
  palette: GlobePalette,
): void {
  ctx.save();
  ctx.strokeStyle = palette.graticuleGrid;
  ctx.lineWidth = 0.85;

  for (let lon = -180; lon < 180; lon += 30) {
    ctx.beginPath();
    let started = false;
    for (let lat = -80; lat <= 80; lat += 6) {
      const p = projectPoint(lat, lon, view);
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
    for (let lon = -180; lon <= 180; lon += 6) {
      const p = projectPoint(lat, lon, view);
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
  ctx.restore();
}

function drawLandmasses(
  ctx: CanvasRenderingContext2D,
  state: GlobeRenderState,
  palette: GlobePalette,
): void {
  ctx.save();
  ctx.fillStyle = state.nightMode ? palette.landNight : palette.landDay;
  ctx.strokeStyle = palette.coastlineStroke;
  ctx.lineWidth = 0.9;
  ctx.lineJoin = "round";

  for (const poly of LANDMASS_POLYGONS) {
    const clipped = clipPolygonToHemisphere(poly.ring, state.view);
    if (clipped.length >= 3) {
      const firstClipped = clipped[0];
      if (firstClipped !== undefined) {
        ctx.beginPath();
        ctx.moveTo(firstClipped.x, firstClipped.y);
        for (let i = 1; i < clipped.length; i += 1) {
          const pt = clipped[i];
          if (pt !== undefined) {
            ctx.lineTo(pt.x, pt.y);
          }
        }
        ctx.closePath();
        ctx.fill();
      }
    }

    if (poly.ring.length < 2) continue;
    ctx.beginPath();
    let started = false;
    let firstFront: ProjectedPoint | null = null;
    for (let i = 0; i < poly.ring.length; i += 1) {
      const coord = poly.ring[i];
      if (coord === undefined) continue;
      const p = projectPoint(coord[1], coord[0], state.view);
      if (i === 0 && p.z > 0) {
        firstFront = p;
      }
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
    if (started && firstFront !== null) {
      ctx.lineTo(firstFront.x, firstFront.y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawBeacons(
  ctx: CanvasRenderingContext2D,
  state: GlobeRenderState,
  palette: GlobePalette,
): void {
  ctx.save();
  for (let index = 0; index < state.beacons.length; index += 1) {
    const beacon = state.beacons[index];
    if (beacon === undefined) continue;
    const p = projectPoint(beacon.lat, beacon.lon, state.view);
    if (p.z <= BEACON_MIN_Z) continue;

    const isActive = beacon.activeCount > 0 || Boolean(beacon.isUserCity);
    const pulse = state.reducedMotion
      ? 0.5
      : (Math.sin((state.elapsedMs / 1000) * 2.2 + index * 1.1) + 1) / 2;

    if (isActive) {
      const haloRadius = 5.5 + pulse * 6.5;
      const glow = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, haloRadius);
      glow.addColorStop(0, palette.beaconHalo);
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, haloRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = palette.beaconCore;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.3 + pulse * 0.7, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = palette.beaconInactive;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }

    if (beacon.id === state.selectedBeaconId || beacon.id === state.hoveredBeaconId) {
      ctx.strokeStyle = palette.selectedRing;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawArcs(
  ctx: CanvasRenderingContext2D,
  state: GlobeRenderState,
  palette: GlobePalette,
): void {
  ctx.save();
  ctx.lineCap = "round";

  for (let index = 0; index < state.arcs.length; index += 1) {
    const arc = state.arcs[index];
    if (arc === undefined) continue;

    let progress: number;
    if (state.reducedMotion) {
      progress = arc.persistent ? 0.68 : 0.85;
    } else if (arc.persistent) {
      const phase = (index * 0.37) % 1.35;
      progress = ((state.elapsedMs / 1000) * 0.22 + phase) % 1.35;
    } else {
      const createdAtMs = arc.createdAtMs ?? state.nowMs;
      const durationMs = Math.max(1, arc.durationMs ?? 2400);
      progress = (state.nowMs - createdAtMs) / durationMs;
      if (progress < 0 || progress > 1.25) continue;
    }

    const head = Math.min(1, progress);
    const tail = Math.max(0, head - 0.38);
    if (head <= tail) continue;

    const steps = 20;
    const samples: { readonly proj: ProjectedPoint; readonly frac: number }[] = [];
    for (let s = 0; s <= steps; s += 1) {
      const frac = s / steps;
      const t = tail + frac * (head - tail);
      const sample = arcPoint(arc.from, arc.to, t, ARC_MAX_LIFT);
      const proj = projectPoint(sample.lat, sample.lon, state.view, sample.altitude);
      samples.push({ proj, frac });
    }

    for (let s = 1; s < samples.length; s += 1) {
      const prev = samples[s - 1];
      const curr = samples[s];
      if (prev === undefined || curr === undefined) continue;
      if (!prev.proj.visible || !curr.proj.visible) continue;

      ctx.globalAlpha = 0.2 + 0.8 * curr.frac;
      ctx.lineWidth = 1.1 + curr.frac * 1.15;
      if (arc.kind === "ameen") {
        ctx.strokeStyle = curr.frac < 0.45 ? palette.ameenMid : palette.ameenStroke;
      } else {
        ctx.strokeStyle = palette.duaStroke;
      }
      ctx.beginPath();
      ctx.moveTo(prev.proj.x, prev.proj.y);
      ctx.lineTo(curr.proj.x, curr.proj.y);
      ctx.stroke();
    }

    ctx.globalAlpha = 1;
    const tip = samples[samples.length - 1];
    if (tip?.proj.visible) {
      const tipGlow = ctx.createRadialGradient(
        tip.proj.x,
        tip.proj.y,
        0.5,
        tip.proj.x,
        tip.proj.y,
        6.5,
      );
      tipGlow.addColorStop(0, arc.kind === "ameen" ? palette.ameenGlow : palette.duaGlow);
      tipGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = tipGlow;
      ctx.beginPath();
      ctx.arc(tip.proj.x, tip.proj.y, 6.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = arc.kind === "ameen" ? palette.ameenStroke : palette.duaStroke;
      ctx.beginPath();
      ctx.arc(tip.proj.x, tip.proj.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function renderGlobeFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: GlobeRenderState,
  palette: GlobePalette,
  shadeLayer: NightShadeLayer | null = null,
): void {
  ctx.clearRect(0, 0, width, height);
  const { cx, cy, radius: r } = state.view;
  if (r <= 0 || width <= 0 || height <= 0) return;

  drawStarfield(ctx, width, height, state.view, palette.selectedRing);

  const halo = ctx.createRadialGradient(cx, cy, r * 0.88, cx, cy, r * 1.32);
  halo.addColorStop(0, palette.atmosphericHalo);
  halo.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.32, 0, Math.PI * 2);
  ctx.fill();

  drawReticle(ctx, state.view, palette);

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  const ocean = ctx.createRadialGradient(cx - r * 0.28, cy - r * 0.25, r * 0.1, cx, cy, r);
  ocean.addColorStop(0, palette.oceanTop);
  ocean.addColorStop(0.65, palette.oceanMid);
  ocean.addColorStop(1, palette.oceanEdge);
  ctx.fillStyle = ocean;
  ctx.fillRect(cx - r - 1, cy - r - 1, r * 2 + 2, r * 2 + 2);

  drawGraticule(ctx, state.view, palette);
  drawLandmasses(ctx, state, palette);
  drawSphereShading(ctx, state.view);
  shadeLayer?.draw(ctx, state.view, state.band);
  drawBeacons(ctx, state, palette);
  ctx.restore();

  ctx.strokeStyle = palette.outerReticleRing;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  drawArcs(ctx, state, palette);
}
