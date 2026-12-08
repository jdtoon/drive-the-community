import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LANDMASS_POLYGONS, type LandRegion } from "../src/lib/globe/landmasses.js";
import {
  arcPoint,
  bandRing,
  bandSpanDeg,
  clampLat,
  clampToLimb,
  clipPolygonToHemisphere,
  dragCenter,
  type GlobeView,
  greatCircleDistanceRad,
  hitTest,
  interpolateCenter,
  isLonInBand,
  isPointInBand,
  MAX_LAT_DEG,
  normalizeLon,
  projectPoint,
  projectToViewSpace,
  shortestLonDelta,
  slerp,
} from "../src/lib/globe/projection.js";

const DEFAULT_VIEW: GlobeView = {
  centerLon: 0,
  centerLat: 0,
  radius: 200,
  cx: 250,
  cy: 250,
};

describe("globe projection & math", () => {
  describe("normalizeLon & shortestLonDelta", () => {
    it("normalizes boundary and wrapped longitudes into [-180, 180)", () => {
      expect(normalizeLon(-180)).toBe(-180);
      expect(normalizeLon(180)).toBe(-180);
      expect(normalizeLon(360)).toBe(0);
      expect(normalizeLon(-540)).toBe(-180);
      expect(normalizeLon(185)).toBe(-175);
      expect(normalizeLon(-185)).toBe(175);
    });

    it("computes shortest signed longitude deltas across the antimeridian", () => {
      expect(shortestLonDelta(170, -150)).toBe(40);
      expect(shortestLonDelta(-150, 170)).toBe(-40);
      expect(shortestLonDelta(0, 180)).toBe(-180);
      expect(shortestLonDelta(-180, 180)).toBe(0);
      expect(shortestLonDelta(360, -540)).toBe(-180);
    });
  });

  describe("clampLat", () => {
    it("clamps latitudes to [-MAX_LAT_DEG, MAX_LAT_DEG] ([-85, 85])", () => {
      expect(MAX_LAT_DEG).toBe(85);
      expect(clampLat(90)).toBe(85);
      expect(clampLat(-90)).toBe(-85);
      expect(clampLat(85)).toBe(85);
      expect(clampLat(-85)).toBe(-85);
      expect(clampLat(21.4225)).toBe(21.4225);
    });
  });

  describe("projectPoint & limb precision", () => {
    it("distinguishes front (z >= 0) vs back (z < 0) hemisphere points", () => {
      const center = projectPoint(0, 0, DEFAULT_VIEW);
      expect(center.visible).toBe(true);
      expect(center.z).toBeCloseTo(1, 6);
      expect(center.x).toBeCloseTo(DEFAULT_VIEW.cx, 6);
      expect(center.y).toBeCloseTo(DEFAULT_VIEW.cy, 6);

      const back = projectPoint(0, 180, DEFAULT_VIEW);
      expect(back.visible).toBe(false);
      expect(back.z).toBeCloseTo(-1, 6);

      const slightlyBack = projectPoint(0, 90.0001, DEFAULT_VIEW);
      expect(slightlyBack.z).toBeLessThan(0);
      expect(slightlyBack.visible).toBe(false);
    });

    it("never marks far-side surface points visible at altitude = 0 due to FP overshoot", () => {
      const tiltedView: GlobeView = {
        centerLon: 37.123456789,
        centerLat: 24.987654321,
        radius: 180,
        cx: 200,
        cy: 200,
      };
      for (let lat = -85; lat <= 85; lat += 5) {
        for (let lon = -180; lon < 180; lon += 5) {
          const p = projectPoint(lat, lon, tiltedView, 0);
          if (p.z < 0) {
            expect(p.visible).toBe(false);
          } else {
            expect(p.visible).toBe(true);
          }
        }
      }
    });

    it("keeps elevated points (altitude > 0) visible outside the unit circle on the far hemisphere", () => {
      // At (0, 95) relative to (0, 0): z < 0, sin(95 deg) ~ 0.9962.
      // With altitude = 0.2, sx = 0.9962 * 1.2 > 1 so it rises past the limb.
      const elevated = projectPoint(0, 95, DEFAULT_VIEW, 0.2);
      const sx = (elevated.x - DEFAULT_VIEW.cx) / DEFAULT_VIEW.radius;
      const sy = (DEFAULT_VIEW.cy - elevated.y) / DEFAULT_VIEW.radius;
      expect(elevated.z).toBeLessThan(0);
      expect(sx * sx + sy * sy).toBeGreaterThan(1);
      expect(elevated.visible).toBe(true);

      // Deep behind the globe center: sx^2 + sy^2 < 1 even with altitude, so occluded.
      const occluded = projectPoint(0, 175, DEFAULT_VIEW, 0.2);
      expect(occluded.z).toBeLessThan(0);
      expect(occluded.visible).toBe(false);
    });

    it("clampToLimb pins invisible points onto the unit circle", () => {
      const far = projectPoint(20, 160, DEFAULT_VIEW);
      expect(far.visible).toBe(false);
      const clamped = clampToLimb(far, DEFAULT_VIEW);
      const dist = Math.hypot(clamped.x - DEFAULT_VIEW.cx, clamped.y - DEFAULT_VIEW.cy);
      expect(dist).toBeCloseTo(DEFAULT_VIEW.radius, 5);
    });
  });

  describe("clipPolygonToHemisphere", () => {
    it("clips polygons straddling the horizon without NaN or antipode spikes", () => {
      const eurasiaLike: readonly (readonly [number, number])[] = [
        [-10, 35],
        [60, 70],
        [170, 65],
        [140, 10],
        [60, 10],
      ];
      const clipped = clipPolygonToHemisphere(eurasiaLike, {
        centerLon: 20,
        centerLat: 30,
        radius: 200,
        cx: 250,
        cy: 250,
      });

      expect(clipped.length).toBeGreaterThanOrEqual(3);
      for (const pt of clipped) {
        expect(Number.isFinite(pt.x)).toBe(true);
        expect(Number.isFinite(pt.y)).toBe(true);
        const dist = Math.hypot(pt.x - 250, pt.y - 250);
        expect(dist).toBeLessThanOrEqual(200 + 1e-6);
      }
    });

    it("follows the circular limb between exit and entry points instead of chord-cutting", () => {
      // Wide equatorial band spanning -120..120 deg centered at lon=0, lat=0:
      // exits front hemisphere on the east (+90) and re-enters on the west (-90) at different lats.
      const wideRing: readonly (readonly [number, number])[] = [
        [-40, -10],
        [120, -10],
        [120, 50],
        [-120, 50],
        [-120, -10],
      ];
      const clipped = clipPolygonToHemisphere(wideRing, DEFAULT_VIEW);
      expect(clipped.length).toBeGreaterThan(6);

      // Verify limb arc samples sit on the unit circle radius (200px) rather than cutting straight across.
      const limbPoints = clipped.filter((pt) => {
        const dist = Math.hypot(pt.x - DEFAULT_VIEW.cx, pt.y - DEFAULT_VIEW.cy);
        return Math.abs(dist - DEFAULT_VIEW.radius) < 1e-3;
      });
      expect(limbPoints.length).toBeGreaterThanOrEqual(4);
    });

    it("returns empty array when polygon is completely on the back hemisphere or degenerate", () => {
      const backPoly: readonly (readonly [number, number])[] = [
        [160, -20],
        [170, 20],
        [-170, 20],
        [-160, -20],
      ];
      expect(clipPolygonToHemisphere(backPoly, DEFAULT_VIEW)).toEqual([]);
      expect(
        clipPolygonToHemisphere(
          [
            [0, 0],
            [10, 10],
          ],
          DEFAULT_VIEW,
        ),
      ).toEqual([]);
      expect(clipPolygonToHemisphere(backPoly, { ...DEFAULT_VIEW, radius: 0 })).toEqual([]);
    });

    it("projectToViewSpace produces unit-length vectors", () => {
      const v = projectToViewSpace(21.4225, 39.8262, 10, 15);
      expect(Math.hypot(v.x, v.y, v.z)).toBeCloseTo(1, 6);
    });
  });

  describe("slerp & arcPoint", () => {
    it("matches endpoints at t=0 and t=1 and peaks altitude at t=0.5", () => {
      const makkah = { lat: 21.4225, lon: 39.8262 };
      const london = { lat: 51.5074, lon: -0.1278 };

      const start = slerp(makkah, london, 0);
      const end = slerp(makkah, london, 1);
      expect(start.lat).toBeCloseTo(makkah.lat, 5);
      expect(start.lon).toBeCloseTo(makkah.lon, 5);
      expect(end.lat).toBeCloseTo(london.lat, 5);
      expect(end.lon).toBeCloseTo(london.lon, 5);

      const midArc = arcPoint(makkah, london, 0.5, 0.17);
      expect(midArc.altitude).toBeCloseTo(0.17, 6);
      expect(arcPoint(makkah, london, 0, 0.17).altitude).toBeCloseTo(0, 6);
      expect(arcPoint(makkah, london, 1, 0.17).altitude).toBeCloseTo(0, 6);
      expect(greatCircleDistanceRad(makkah, london)).toBeGreaterThan(0.5);
    });

    it("handles near-identical points and antipodal points without NaN", () => {
      const origin = { lat: 0, lon: 0 };
      const near = { lat: 0, lon: 1e-9 };
      const nearMid = slerp(origin, near, 0.5);
      expect(nearMid).toEqual(origin);

      const antipode = { lat: 0, lon: 180 };
      for (const t of [0, 0.25, 0.5, 0.75, 1]) {
        const p = slerp(origin, antipode, t);
        expect(Number.isNaN(p.lat)).toBe(false);
        expect(Number.isNaN(p.lon)).toBe(false);
        expect(Number.isFinite(p.lat)).toBe(true);
        expect(Number.isFinite(p.lon)).toBe(true);

        const a = arcPoint(origin, antipode, t, 0.17);
        expect(Number.isNaN(a.lat)).toBe(false);
        expect(Number.isNaN(a.lon)).toBe(false);
        expect(Number.isNaN(a.altitude)).toBe(false);
      }

      // Also test polar antipodes where reference axis branch triggers.
      const northPole = { lat: 90, lon: 0 };
      const southPole = { lat: -90, lon: 0 };
      const polarMid = slerp(northPole, southPole, 0.5);
      expect(Number.isFinite(polarMid.lat)).toBe(true);
      expect(Number.isFinite(polarMid.lon)).toBe(true);
      expect(Math.abs(polarMid.lat)).toBeLessThan(1e-5);
    });
  });

  describe("interpolateCenter & dragCenter", () => {
    it("interpolates across the antimeridian via shortest path (170 -> -170 through 180)", () => {
      const mid = interpolateCenter({ lon: 170, lat: 10 }, { lon: -170, lat: 20 }, 0.5);
      expect(Math.abs(mid.lon)).toBeCloseTo(180, 5);
      expect(mid.lat).toBeCloseTo(15, 5);

      const quarter = interpolateCenter({ lon: 170, lat: 0 }, { lon: -170, lat: 0 }, 0.25);
      expect(quarter.lon).toBeGreaterThan(170);
      expect(quarter.lon).toBeLessThan(180);
    });

    it("updates lon/lat monotonically during drag and clamps latitude", () => {
      const c0 = { lon: 10, lat: 20 };
      const cRight = dragCenter(c0, 30, 0, 200);
      const cMoreRight = dragCenter(c0, 60, 0, 200);
      // Dragging right rotates globe east -> centerLon decreases monotonically.
      expect(cRight.lon).toBeLessThan(c0.lon);
      expect(cMoreRight.lon).toBeLessThan(cRight.lon);

      const cDown = dragCenter(c0, 0, 30, 200);
      const cMoreDown = dragCenter(c0, 0, 60, 200);
      expect(cDown.lat).toBeGreaterThan(c0.lat);
      expect(cMoreDown.lat).toBeGreaterThan(cDown.lat);

      const clampedUp = dragCenter({ lon: 0, lat: 80 }, 0, 500, 200);
      const clampedDown = dragCenter({ lon: 0, lat: -80 }, 0, -500, 200);
      expect(clampedUp.lat).toBe(MAX_LAT_DEG);
      expect(clampedDown.lat).toBe(-MAX_LAT_DEG);
    });
  });

  describe("hitTest", () => {
    it("picks the closest front-facing candidate within threshold and ignores far-side ones", () => {
      const candidates = [
        { id: "front-far", lat: 0, lon: 3 },
        { id: "front-near", lat: 0, lon: 1 },
        { id: "limb-edge", lat: 0, lon: 88 }, // cos(88 deg) ~ 0.035 < 0.06
        { id: "back-side", lat: 0, lon: 180 },
      ];

      expect(hitTest(candidates, DEFAULT_VIEW.cx, DEFAULT_VIEW.cy, DEFAULT_VIEW, 20)).toBe(
        "front-near",
      );

      // Outside threshold returns null
      expect(hitTest(candidates, DEFAULT_VIEW.cx, DEFAULT_VIEW.cy, DEFAULT_VIEW, 1)).toBeNull();

      // Limb point at 88 deg has z ~ 0.0349: rejected when minZ = 0.06
      const limbProjected = projectPoint(0, 88, DEFAULT_VIEW);
      expect(
        hitTest(candidates, limbProjected.x, limbProjected.y, DEFAULT_VIEW, 15, 0.06),
      ).toBeNull();

      // Back-side candidate at exact center screen coords is never matched
      expect(
        hitTest(
          [{ id: "back", lat: 0, lon: 180 }],
          DEFAULT_VIEW.cx,
          DEFAULT_VIEW.cy,
          DEFAULT_VIEW,
          50,
        ),
      ).toBeNull();
    });
  });

  describe("twilight band helpers & antimeridian wrap", () => {
    it("handles antimeridian wrap in bandSpanDeg, isLonInBand, bandRing, and isPointInBand", () => {
      expect(bandSpanDeg(165, -155)).toBe(40);
      expect(bandSpanDeg(-170, -130)).toBe(40);
      expect(bandSpanDeg(170, -150)).toBe(40);

      expect(isLonInBand(175, -175, 20)).toBe(true);
      expect(isLonInBand(-170, 175, 20)).toBe(true);
      expect(isLonInBand(0, 175, 20)).toBe(false);

      const band = {
        centerLon: -175,
        halfWidthDeg: 20,
        meridianCurve: [
          { lat: 30, westLon: 165, eastLon: -155 },
          { lat: -30, westLon: 165, eastLon: -155 },
        ],
      };

      const ring = bandRing(band.meridianCurve);
      expect(ring).toHaveLength(4);
      expect(ring[0]).toEqual({ lat: -30, lon: 165 });
      expect(ring[2]).toEqual({ lat: 30, lon: -155 });

      expect(isPointInBand(0, 178, band)).toBe(true);
      expect(isPointInBand(0, -178, band)).toBe(true);
      expect(isPointInBand(0, -155, band)).toBe(true);
      expect(isPointInBand(0, 150, band)).toBe(false);
      expect(isPointInBand(0, -140, band)).toBe(false);
    });
  });

  describe("LANDMASS_POLYGONS invariants", () => {
    it("contains valid, unique polygons covering all required regions within ~15-25 KB", () => {
      expect(LANDMASS_POLYGONS.length).toBeGreaterThan(10);

      const ids = new Set<string>();
      const regions = new Set<LandRegion>();

      for (const poly of LANDMASS_POLYGONS) {
        expect(poly.id.trim().length).toBeGreaterThan(0);
        expect(poly.name.trim().length).toBeGreaterThan(0);
        expect(ids.has(poly.id)).toBe(false);
        ids.add(poly.id);
        regions.add(poly.region);

        expect(poly.ring.length).toBeGreaterThanOrEqual(4);
        for (const [lon, lat] of poly.ring) {
          expect(Number.isFinite(lon)).toBe(true);
          expect(Number.isFinite(lat)).toBe(true);
          expect(lon).toBeGreaterThanOrEqual(-180);
          expect(lon).toBeLessThanOrEqual(180);
          expect(lat).toBeGreaterThanOrEqual(-85);
          expect(lat).toBeLessThanOrEqual(85);
        }
      }

      const requiredRegions: readonly LandRegion[] = [
        "africa",
        "europe",
        "asia",
        "oceania",
        "americas",
        "arctic",
      ];
      for (const region of requiredRegions) {
        expect(regions.has(region)).toBe(true);
      }

      const byteSize = readFileSync(
        new URL("../src/lib/globe/landmasses.ts", import.meta.url),
      ).byteLength;
      expect(byteSize).toBeGreaterThanOrEqual(10_000);
      expect(byteSize).toBeLessThanOrEqual(30_000);
    });
  });
});
