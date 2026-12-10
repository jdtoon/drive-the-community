/**
 * Pure orthographic-globe math. No DOM, no clocks, no randomness.
 * Longitudes/latitudes are in degrees; screen space is CSS pixels.
 */

const DEG = 180 / Math.PI;
const RAD = Math.PI / 180;
export const MAX_LAT_DEG = 85;

export interface GeoPoint {
  readonly lat: number;
  readonly lon: number;
}

export interface GlobeView {
  readonly centerLon: number;
  readonly centerLat: number;
  readonly radius: number;
  readonly cx: number;
  readonly cy: number;
}

export interface ProjectedPoint {
  readonly x: number;
  readonly y: number;
  /** Depth toward the viewer; negative means on the far side. */
  readonly z: number;
  readonly visible: boolean;
}

export interface ArcSample extends GeoPoint {
  /** Height above the surface as a fraction of the globe radius. */
  readonly altitude: number;
}

export interface CenterPoint {
  readonly lon: number;
  readonly lat: number;
}

export interface HitCandidate extends GeoPoint {
  readonly id: string;
}

export interface BandEdgePoint {
  readonly lat: number;
  readonly westLon: number;
  readonly eastLon: number;
}

export interface ViewPoint3D {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface ScreenPoint2D {
  readonly x: number;
  readonly y: number;
}

export function normalizeLon(lon: number): number {
  const wrapped = (((lon + 180) % 360) + 360) % 360;
  return wrapped - 180;
}

export function shortestLonDelta(from: number, to: number): number {
  return normalizeLon(to - from);
}

export function clampLat(lat: number): number {
  return Math.max(-MAX_LAT_DEG, Math.min(MAX_LAT_DEG, lat));
}

export function projectToViewSpace(
  lat: number,
  lon: number,
  centerLon: number,
  centerLat: number,
): ViewPoint3D {
  const phi = lat * RAD;
  const lam = (lon - centerLon) * RAD;
  const phi0 = centerLat * RAD;
  const cosPhi = Math.cos(phi);
  return {
    x: cosPhi * Math.sin(lam),
    y: Math.cos(phi0) * Math.sin(phi) - Math.sin(phi0) * cosPhi * Math.cos(lam),
    z: Math.sin(phi0) * Math.sin(phi) + Math.cos(phi0) * cosPhi * Math.cos(lam),
  };
}

export function projectPoint(
  lat: number,
  lon: number,
  view: GlobeView,
  altitude = 0,
): ProjectedPoint {
  const v = projectToViewSpace(lat, lon, view.centerLon, view.centerLat);
  const scale = 1 + altitude;
  const sx = v.x * scale;
  const sy = v.y * scale;
  return {
    x: view.cx + sx * view.radius,
    y: view.cy - sy * view.radius,
    z: v.z * scale,
    visible: v.z >= 0 || (altitude > 0 && sx * sx + sy * sy > 1),
  };
}

interface ClippedVertex {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly limbKind?: "exit" | "entry";
}

function intersectLimb(a: ViewPoint3D, b: ViewPoint3D, limbKind: "exit" | "entry"): ClippedVertex {
  const denom = a.z - b.z;
  const t = denom === 0 ? 0 : Math.max(0, Math.min(1, a.z / denom));
  const ix = a.x + t * (b.x - a.x);
  const iy = a.y + t * (b.y - a.y);
  const len = Math.hypot(ix, iy);
  if (len > 1e-9) {
    return { x: ix / len, y: iy / len, z: 0, limbKind };
  }
  return { x: 1, y: 0, z: 0, limbKind };
}

/**
 * Clips a [lon, lat] polygon ring to the front hemisphere (z >= 0) using
 * Sutherland-Hodgman 3D plane clipping and circular limb-arc insertion.
 */
export function clipPolygonToHemisphere(
  ring: readonly (readonly [lon: number, lat: number])[],
  view: GlobeView,
): ScreenPoint2D[] {
  if (ring.length < 3 || view.radius <= 0) return [];

  const viewPts: ViewPoint3D[] = [];
  for (const [lon, lat] of ring) {
    viewPts.push(projectToViewSpace(lat, lon, view.centerLon, view.centerLat));
  }

  const clipped: ClippedVertex[] = [];
  const count = viewPts.length;
  for (let i = 0; i < count; i += 1) {
    const prev = viewPts[(i + count - 1) % count];
    const curr = viewPts[i];
    if (prev === undefined || curr === undefined) continue;

    const prevInside = prev.z >= 0;
    const currInside = curr.z >= 0;

    if (prevInside && currInside) {
      clipped.push(curr);
    } else if (prevInside && !currInside) {
      clipped.push(intersectLimb(prev, curr, "exit"));
    } else if (!prevInside && currInside) {
      clipped.push(intersectLimb(prev, curr, "entry"));
      clipped.push(curr);
    }
  }

  if (clipped.length < 3) return [];

  const out: ScreenPoint2D[] = [];
  const toScreen = (vx: number, vy: number): ScreenPoint2D => ({
    x: view.cx + vx * view.radius,
    y: view.cy - vy * view.radius,
  });

  const cLen = clipped.length;
  for (let i = 0; i < cLen; i += 1) {
    const curr = clipped[i];
    const next = clipped[(i + 1) % cLen];
    if (curr === undefined || next === undefined) continue;

    out.push(toScreen(curr.x, curr.y));

    if (curr.limbKind === "exit" && next.limbKind === "entry") {
      const angleA = Math.atan2(curr.y, curr.x);
      const angleB = Math.atan2(next.y, next.x);
      const dAngle = Math.atan2(Math.sin(angleB - angleA), Math.cos(angleB - angleA));
      if (Math.abs(dAngle) > 0.04) {
        const steps = Math.max(2, Math.ceil(Math.abs(dAngle) / (Math.PI / 24)));
        for (let step = 1; step < steps; step += 1) {
          const ang = angleA + (step / steps) * dAngle;
          out.push(toScreen(Math.cos(ang), Math.sin(ang)));
        }
      }
    }
  }

  return out;
}

/** Pins a far-side point to the limb so filled polygons stay closed. */
export function clampToLimb(point: ProjectedPoint, view: GlobeView): ProjectedPoint {
  if (point.visible) return point;
  const dx = point.x - view.cx;
  const dy = point.y - view.cy;
  const len = Math.hypot(dx, dy);
  if (len === 0) return { ...point, x: view.cx + view.radius, y: view.cy };
  return {
    ...point,
    x: view.cx + (dx / len) * view.radius,
    y: view.cy + (dy / len) * view.radius,
  };
}

type Vec3 = readonly [number, number, number];

function toVec(p: GeoPoint): Vec3 {
  const phi = p.lat * RAD;
  const lam = p.lon * RAD;
  return [Math.cos(phi) * Math.cos(lam), Math.cos(phi) * Math.sin(lam), Math.sin(phi)];
}

function fromVec(v: Vec3): GeoPoint {
  const lat = Math.asin(Math.max(-1, Math.min(1, v[2]))) * DEG;
  const lon = Math.atan2(v[1], v[0]) * DEG;
  return { lat, lon };
}

export function greatCircleDistanceRad(a: GeoPoint, b: GeoPoint): number {
  const va = toVec(a);
  const vb = toVec(b);
  const dot = va[0] * vb[0] + va[1] * vb[1] + va[2] * vb[2];
  return Math.acos(Math.max(-1, Math.min(1, dot)));
}

/** Spherical linear interpolation along the great circle from a to b. */
export function slerp(a: GeoPoint, b: GeoPoint, t: number): GeoPoint {
  const clampedT = Math.max(0, Math.min(1, t));
  const omega = greatCircleDistanceRad(a, b);
  if (omega < 1e-6) return { lat: a.lat, lon: a.lon };
  const va = toVec(a);
  if (omega > Math.PI - 1e-6) {
    const ref: Vec3 = Math.abs(va[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    const cx = va[1] * ref[2] - va[2] * ref[1];
    const cy = va[2] * ref[0] - va[0] * ref[2];
    const cz = va[0] * ref[1] - va[1] * ref[0];
    const len = Math.hypot(cx, cy, cz);
    const perp: Vec3 = len > 0 ? [cx / len, cy / len, cz / len] : [0, 1, 0];
    const angle = clampedT * Math.PI;
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    return fromVec([
      ca * va[0] + sa * perp[0],
      ca * va[1] + sa * perp[1],
      ca * va[2] + sa * perp[2],
    ]);
  }
  const vb = toVec(b);
  const s = Math.sin(omega);
  const wa = Math.sin((1 - clampedT) * omega) / s;
  const wb = Math.sin(clampedT * omega) / s;
  return fromVec([wa * va[0] + wb * vb[0], wa * va[1] + wb * vb[1], wa * va[2] + wb * vb[2]]);
}

/** A point on an elevated great-circle arc; altitude peaks mid-flight. */
export function arcPoint(a: GeoPoint, b: GeoPoint, t: number, maxLift: number): ArcSample {
  const clamped = Math.max(0, Math.min(1, t));
  const p = slerp(a, b, clamped);
  return { lat: p.lat, lon: p.lon, altitude: maxLift * Math.sin(Math.PI * clamped) };
}

export function easeInOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - (-2 * c + 2) ** 3 / 2;
}

export function interpolateCenter(from: CenterPoint, to: CenterPoint, t: number): CenterPoint {
  const e = easeInOutCubic(t);
  return {
    lon: normalizeLon(from.lon + shortestLonDelta(from.lon, to.lon) * e),
    lat: clampLat(from.lat + (to.lat - from.lat) * e),
  };
}

/** Converts a pointer drag (CSS px) into a new globe center. */
export function dragCenter(
  center: CenterPoint,
  dxPx: number,
  dyPx: number,
  radiusPx: number,
): CenterPoint {
  const perPx = DEG / Math.max(1, radiusPx);
  return {
    lon: normalizeLon(center.lon - dxPx * perPx),
    lat: clampLat(center.lat + dyPx * perPx),
  };
}

/** Nearest front-facing candidate within `thresholdPx`, or null. */
export function hitTest(
  candidates: readonly HitCandidate[],
  px: number,
  py: number,
  view: GlobeView,
  thresholdPx: number,
  minZ = 0,
): string | null {
  let best: string | null = null;
  let bestDist = thresholdPx;
  for (const c of candidates) {
    const p = projectPoint(c.lat, c.lon, view);
    if (p.z < minZ) continue;
    const d = Math.hypot(p.x - px, p.y - py);
    if (d <= bestDist) {
      bestDist = d;
      best = c.id;
    }
  }
  return best;
}

/** Closed ring: west edge south→north, then east edge north→south. */
export function bandRing(curve: readonly BandEdgePoint[]): GeoPoint[] {
  const sorted = [...curve].sort((p, q) => p.lat - q.lat);
  const west = sorted.map((p) => ({ lat: p.lat, lon: p.westLon }));
  const east = sorted.map((p) => ({ lat: p.lat, lon: p.eastLon })).reverse();
  return [...west, ...east];
}

/** Eastward angular span from `westLon` to `eastLon` in `[0, 360)`. */
export function bandSpanDeg(westLon: number, eastLon: number): number {
  return (((eastLon - westLon) % 360) + 360) % 360;
}

/** True when `lon` lies inside the band's west→east span (wrap-safe). */
export function isLonInBand(lon: number, centerLon: number, halfWidthDeg: number): boolean {
  return halfWidthDeg >= 0 && Math.abs(shortestLonDelta(centerLon, lon)) <= halfWidthDeg;
}

/** True when `(lat, lon)` falls inside the curved Last-Third band (antimeridian-safe). */
export function isPointInBand(
  lat: number,
  lon: number,
  band: {
    readonly centerLon: number;
    readonly halfWidthDeg: number;
    readonly meridianCurve: readonly BandEdgePoint[];
  },
): boolean {
  if (band.meridianCurve.length === 0) {
    return isLonInBand(lon, band.centerLon, band.halfWidthDeg);
  }

  const sorted = [...band.meridianCurve].sort((a, b) => a.lat - b.lat);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  if (first === undefined || last === undefined) {
    return isLonInBand(lon, band.centerLon, band.halfWidthDeg);
  }

  let westLon: number;
  let spanDeg: number;

  if (lat <= first.lat) {
    westLon = normalizeLon(first.westLon);
    spanDeg = bandSpanDeg(first.westLon, first.eastLon);
  } else if (lat >= last.lat) {
    westLon = normalizeLon(last.westLon);
    spanDeg = bandSpanDeg(last.westLon, last.eastLon);
  } else {
    let lower = first;
    let upper = last;
    for (let i = 0; i < sorted.length - 1; i += 1) {
      const a = sorted[i];
      const b = sorted[i + 1];
      if (a !== undefined && b !== undefined && lat >= a.lat && lat <= b.lat) {
        lower = a;
        upper = b;
        break;
      }
    }
    const latDiff = upper.lat - lower.lat;
    const u = latDiff === 0 ? 0 : (lat - lower.lat) / latDiff;
    westLon = normalizeLon(lower.westLon + shortestLonDelta(lower.westLon, upper.westLon) * u);
    const spanLower = bandSpanDeg(lower.westLon, lower.eastLon);
    const spanUpper = bandSpanDeg(upper.westLon, upper.eastLon);
    spanDeg = spanLower + (spanUpper - spanLower) * u;
  }

  return bandSpanDeg(westLon, lon) <= spanDeg;
}
