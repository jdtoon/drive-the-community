import { computeActiveFinalThirdBand, computeNightWindow } from "@final-third/solar-math";
import { describe, expect, it } from "vitest";
import { buildGlowRows, glowIntensity, rasterizeNightShade } from "../src/night-shade.js";

const SOLSTICES_AND_EQUINOX = ["2026-12-21", "2026-06-21", "2026-03-20"];

describe("night shade", () => {
  it("glows brightest only where it really is the last third of the night", () => {
    for (const day of SOLSTICES_AND_EQUINOX) {
      for (let hour = 0; hour < 24; hour += 3) {
        const now = new Date(`${day}T${String(hour).padStart(2, "0")}:00:00Z`);
        const rows = buildGlowRows(computeActiveFinalThirdBand(now));
        for (const lat of [-35, 0, 35]) {
          let bestLon = 0;
          for (let lon = -180; lon < 180; lon += 1) {
            if (glowIntensity(lat, lon, rows) > glowIntensity(lat, bestLon, rows)) bestLon = lon;
          }
          expect(computeNightWindow(lat, bestLon, now).isInsideFinalThird).toBe(true);
        }
      }
    }
  });

  it("has no hard edge anywhere: neighbouring degrees never jump", () => {
    for (const day of SOLSTICES_AND_EQUINOX) {
      for (const hour of ["00", "09", "14"]) {
        const rows = buildGlowRows(computeActiveFinalThirdBand(new Date(`${day}T${hour}:00:00Z`)));
        let biggestStep = 0;
        for (let lat = -89; lat <= 89; lat += 1) {
          for (let lon = -180; lon <= 180; lon += 1) {
            const here = glowIntensity(lat, lon, rows);
            biggestStep = Math.max(
              biggestStep,
              Math.abs(here - glowIntensity(lat, lon + 1, rows)),
              Math.abs(here - glowIntensity(lat + 1, lon, rows)),
            );
          }
        }
        expect(biggestStep).toBeLessThan(0.25);
      }
    }
  });

  it("shades the night side dark and leaves the subsolar point lit", () => {
    const band = computeActiveFinalThirdBand(new Date("2026-12-10T09:00:00Z"));
    const rows = buildGlowRows(band);
    const size = 16;
    const centerAlpha = (lon: number, lat: number): number => {
      const out = new Uint8ClampedArray(size * size * 4);
      rasterizeNightShade(out, size, band, rows, { lon, lat });
      return out[((size / 2) * size + size / 2) * 4 + 3] ?? 0;
    };
    expect(centerAlpha(band.subsolarLon, band.subsolarLat)).toBeLessThan(40);
    expect(centerAlpha(band.subsolarLon + 180, -band.subsolarLat)).toBeGreaterThan(100);
  });
});
