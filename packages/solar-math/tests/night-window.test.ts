import { describe, expect, it } from "vitest";
import { computeNightWindow, DEFAULT_FAJR_ANGLE_DEG } from "../src/index.js";

const THREE_MINUTES_MS = 3 * 60 * 1000;

interface GoldenReferenceCase {
  readonly city: string;
  readonly solstice: "Dec" | "Jun";
  readonly lat: number;
  readonly lon: number;
  readonly queryIso: string;
  readonly expectedMaghribIso: string;
  readonly expectedFajrIso: string;
  readonly expectFallback: boolean;
}

/**
 * Independent astronomical reference values computed via Jean Meeus Ch. 25 / USNO
 * solar coordinates (sunset altitude -0.833 deg, Fajr altitude -18 deg),
 * and 1/7th-of-night rule for high-latitude continuous astronomical twilight.
 */
const GOLDEN_SOLSTICE_MATRIX: readonly GoldenReferenceCase[] = [
  {
    city: "Johannesburg",
    solstice: "Dec",
    lat: -26.2041,
    lon: 28.0473,
    queryIso: "2026-12-21T15:00:00Z",
    expectedMaghribIso: "2026-12-21T16:59:00Z",
    expectedFajrIso: "2026-12-22T01:41:00Z",
    expectFallback: false,
  },
  {
    city: "Johannesburg",
    solstice: "Jun",
    lat: -26.2041,
    lon: 28.0473,
    queryIso: "2026-06-21T14:00:00Z",
    expectedMaghribIso: "2026-06-21T15:24:00Z",
    expectedFajrIso: "2026-06-22T03:32:00Z",
    expectFallback: false,
  },
  {
    city: "Makkah",
    solstice: "Dec",
    lat: 21.4225,
    lon: 39.8262,
    queryIso: "2026-12-21T13:00:00Z",
    expectedMaghribIso: "2026-12-21T14:43:00Z",
    expectedFajrIso: "2026-12-22T02:34:00Z",
    expectFallback: false,
  },
  {
    city: "Makkah",
    solstice: "Jun",
    lat: 21.4225,
    lon: 39.8262,
    queryIso: "2026-06-21T14:00:00Z",
    expectedMaghribIso: "2026-06-21T16:05:00Z",
    expectedFajrIso: "2026-06-22T01:14:00Z",
    expectFallback: false,
  },
  {
    city: "London",
    solstice: "Dec",
    lat: 51.5074,
    lon: -0.1278,
    queryIso: "2026-12-21T14:00:00Z",
    expectedMaghribIso: "2026-12-21T15:53:00Z",
    expectedFajrIso: "2026-12-22T05:59:00Z",
    expectFallback: false,
  },
  {
    city: "London",
    solstice: "Jun",
    lat: 51.5074,
    lon: -0.1278,
    queryIso: "2026-06-21T18:00:00Z",
    // At 51.5074 N on Jun 21, min solar altitude is -15.05 deg (> -18 deg),
    // so 1/7th-of-night rule applies between 20:21Z sunset and 03:43Z sunrise.
    expectedMaghribIso: "2026-06-21T20:21:00Z",
    expectedFajrIso: "2026-06-22T02:40:00Z",
    expectFallback: true,
  },
  {
    city: "Jakarta",
    solstice: "Dec",
    lat: -6.2088,
    lon: 106.8456,
    queryIso: "2026-12-21T09:00:00Z",
    expectedMaghribIso: "2026-12-21T11:05:00Z",
    expectedFajrIso: "2026-12-21T21:20:00Z",
    expectFallback: false,
  },
  {
    city: "Jakarta",
    solstice: "Jun",
    lat: -6.2088,
    lon: 106.8456,
    queryIso: "2026-06-21T09:00:00Z",
    expectedMaghribIso: "2026-06-21T10:47:00Z",
    expectedFajrIso: "2026-06-21T21:46:00Z",
    expectFallback: false,
  },
  {
    city: "Detroit",
    solstice: "Dec",
    lat: 42.3314,
    lon: -83.0458,
    queryIso: "2026-12-21T20:00:00Z",
    expectedMaghribIso: "2026-12-21T22:02:00Z",
    expectedFajrIso: "2026-12-22T11:16:00Z",
    expectFallback: false,
  },
  {
    city: "Detroit",
    solstice: "Jun",
    lat: 42.3314,
    lon: -83.0458,
    queryIso: "2026-06-21T22:00:00Z",
    expectedMaghribIso: "2026-06-22T01:12:00Z",
    expectedFajrIso: "2026-06-22T07:41:00Z",
    expectFallback: false,
  },
  {
    city: "Oslo",
    solstice: "Dec",
    lat: 59.9139,
    lon: 10.7522,
    queryIso: "2026-12-21T12:00:00Z",
    expectedMaghribIso: "2026-12-21T14:12:00Z",
    expectedFajrIso: "2026-12-22T05:32:00Z",
    expectFallback: false,
  },
  {
    city: "Oslo",
    solstice: "Jun",
    lat: 59.9139,
    lon: 10.7522,
    queryIso: "2026-06-21T18:00:00Z",
    // Continuous twilight at 59.9139 N on Jun 21: 20:43Z sunset to 01:53Z sunrise -> 1/7th rule.
    expectedMaghribIso: "2026-06-21T20:43:00Z",
    expectedFajrIso: "2026-06-22T01:09:00Z",
    expectFallback: true,
  },
];

describe("computeNightWindow — Golden City x Solstice Matrix (12 cases)", () => {
  it.each(
    GOLDEN_SOLSTICE_MATRIX,
  )("$city ($solstice solstice) matches independent astronomical reference within ±3 minutes", (tc) => {
    const result = computeNightWindow(tc.lat, tc.lon, new Date(tc.queryIso));

    expect(Number.isFinite(result.maghribUtc.getTime())).toBe(true);
    expect(Number.isFinite(result.finalThirdStartUtc.getTime())).toBe(true);
    expect(Number.isFinite(result.fajrUtc.getTime())).toBe(true);
    expect(result.maghribUtc.getTime()).toBeLessThan(result.finalThirdStartUtc.getTime());
    expect(result.finalThirdStartUtc.getTime()).toBeLessThan(result.fajrUtc.getTime());
    expect(result.isHighLatitudeFallback).toBe(tc.expectFallback);

    const expectedMaghribMs = Date.parse(tc.expectedMaghribIso);
    const expectedFajrMs = Date.parse(tc.expectedFajrIso);
    const expectedThirdMs = expectedFajrMs - (expectedFajrMs - expectedMaghribMs) / 3;

    expect(Math.abs(result.maghribUtc.getTime() - expectedMaghribMs)).toBeLessThanOrEqual(
      THREE_MINUTES_MS,
    );
    expect(Math.abs(result.fajrUtc.getTime() - expectedFajrMs)).toBeLessThanOrEqual(
      THREE_MINUTES_MS,
    );
    expect(Math.abs(result.finalThirdStartUtc.getTime() - expectedThirdMs)).toBeLessThanOrEqual(
      THREE_MINUTES_MS,
    );
  });
});

describe("computeNightWindow — Boundaries, High-Lat, Antimeridian & Validation", () => {
  it("resolves 03:00 local post-midnight inside the active night from yesterday's Maghrib", () => {
    // Johannesburg is UTC+2: 2026-12-22T01:00:00Z is 03:00 SAST on Dec 22.
    // Active night started at 2026-12-21T16:59Z and ends at Fajr ~2026-12-22T01:41Z.
    const atThreeAmLocal = new Date("2026-12-22T01:00:00Z");
    const win = computeNightWindow(-26.2041, 28.0473, atThreeAmLocal);

    expect(win.maghribUtc.toISOString().slice(0, 10)).toBe("2026-12-21");
    expect(win.isInsideFinalThird).toBe(true);
    expect(win.progressRatio).toBeGreaterThan(0);
    expect(win.progressRatio).toBeLessThan(1);
    expect(win.minutesUntilStart).toBe(0);
    expect(win.minutesUntilFajr).toBeGreaterThan(30);
  });

  it("handles pre-Maghrib and post-Fajr boundary transitions cleanly", () => {
    // 2026-12-21T15:00Z is before Johannesburg Maghrib (~16:59Z)
    const preMaghrib = computeNightWindow(-26.2041, 28.0473, new Date("2026-12-21T15:00:00Z"));
    expect(preMaghrib.isInsideFinalThird).toBe(false);
    expect(preMaghrib.progressRatio).toBe(0);
    expect(preMaghrib.minutesUntilStart).toBeGreaterThan(0);
    expect(preMaghrib.minutesUntilFajr).toBeGreaterThan(preMaghrib.minutesUntilStart);

    // Exactly at finalThirdStartUtc -> isInsideFinalThird === true, progressRatio === 0
    const atStart = computeNightWindow(-26.2041, 28.0473, preMaghrib.finalThirdStartUtc);
    expect(atStart.isInsideFinalThird).toBe(true);
    expect(atStart.progressRatio).toBe(0);
    expect(atStart.minutesUntilStart).toBe(0);

    // 1 minute after Fajr -> advances to the following night
    const postFajrTime = new Date(preMaghrib.fajrUtc.getTime() + 60_000);
    const postFajr = computeNightWindow(-26.2041, 28.0473, postFajrTime);
    expect(postFajr.maghribUtc.getTime()).toBeGreaterThan(preMaghrib.fajrUtc.getTime());
    expect(postFajr.isInsideFinalThird).toBe(false);
    expect(postFajr.progressRatio).toBe(0);
  });

  it("handles extreme polar circle midnight sun & polar night without NaN", () => {
    for (const iso of ["2026-06-21T12:00:00Z", "2026-12-21T12:00:00Z"]) {
      const polar = computeNightWindow(78.2232, 15.6267, new Date(iso));
      expect(polar.isHighLatitudeFallback).toBe(true);
      expect(Number.isFinite(polar.maghribUtc.getTime())).toBe(true);
      expect(Number.isFinite(polar.finalThirdStartUtc.getTime())).toBe(true);
      expect(Number.isFinite(polar.fajrUtc.getTime())).toBe(true);
      expect(polar.maghribUtc.getTime()).toBeLessThan(polar.finalThirdStartUtc.getTime());
      expect(polar.finalThirdStartUtc.getTime()).toBeLessThan(polar.fajrUtc.getTime());
    }
  });

  it("wraps ±180° longitudes consistently and normalizes positive fajrAngle", () => {
    const now = new Date("2026-12-21T06:00:00Z");
    const eastEdge = computeNightWindow(-18.1416, 179.5, now);
    const wrappedWest = computeNightWindow(-18.1416, -180.5, now);
    const wrappedPlus360 = computeNightWindow(-18.1416, 539.5, now);

    expect(wrappedWest.maghribUtc.getTime()).toBe(eastEdge.maghribUtc.getTime());
    expect(wrappedWest.fajrUtc.getTime()).toBe(eastEdge.fajrUtc.getTime());
    expect(wrappedPlus360.maghribUtc.getTime()).toBe(eastEdge.maghribUtc.getTime());

    const negAngle = computeNightWindow(21.4225, 39.8262, now, DEFAULT_FAJR_ANGLE_DEG);
    const posAngle = computeNightWindow(21.4225, 39.8262, now, 18);
    expect(posAngle.fajrUtc.getTime()).toBe(negAngle.fajrUtc.getTime());
    expect(posAngle.finalThirdStartUtc.getTime()).toBe(negAngle.finalThirdStartUtc.getTime());
  });

  it("throws RangeError on non-finite coordinates, invalid Date, or out-of-range fajrAngle", () => {
    const validNow = new Date("2026-12-21T12:00:00Z");

    expect(() => computeNightWindow(Number.NaN, 0, validNow)).toThrow(RangeError);
    expect(() => computeNightWindow(0, Number.POSITIVE_INFINITY, validNow)).toThrow(RangeError);
    expect(() => computeNightWindow(0, Number.NEGATIVE_INFINITY, validNow)).toThrow(RangeError);
    expect(() => computeNightWindow(0, 0, new Date("invalid"))).toThrow(RangeError);
    expect(() => computeNightWindow(0, 0, validNow, Number.NaN)).toThrow(RangeError);
    expect(() => computeNightWindow(0, 0, validNow, 0)).toThrow(RangeError);
    expect(() => computeNightWindow(0, 0, validNow, -0.5)).toThrow(RangeError);
    expect(() => computeNightWindow(0, 0, validNow, -46)).toThrow(RangeError);
    expect(() => computeNightWindow(0, 0, validNow, 50)).toThrow(RangeError);
  });
});
