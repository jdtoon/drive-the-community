import { describe, expect, it } from "vitest";
import {
  buildFinalThirdIcs,
  computeActiveFinalThirdBand,
  computeNightWindow,
} from "../src/index.js";

describe("computeActiveFinalThirdBand", () => {
  it.each([
    "2026-12-21T00:00:00Z",
    "2026-06-21T00:00:00Z",
    "2026-06-21T12:00:00Z",
  ])("produces continuous finite geometry with eastward orientation at %s", (iso) => {
    const now = new Date(iso);
    const band = computeActiveFinalThirdBand(now);

    expect(band.meridianCurve.length).toBeGreaterThanOrEqual(13);
    expect(Number.isFinite(band.centerLon)).toBe(true);
    expect(band.centerLon).toBeGreaterThanOrEqual(-180);
    expect(band.centerLon).toBeLessThanOrEqual(180);
    expect(Number.isFinite(band.halfWidthDeg)).toBe(true);
    expect(band.halfWidthDeg).toBeGreaterThan(0);
    expect(band.halfWidthDeg).toBeLessThan(90);

    for (const pt of band.meridianCurve) {
      expect(Number.isFinite(pt.lat)).toBe(true);
      expect(Number.isFinite(pt.centerLon)).toBe(true);
      expect(Number.isFinite(pt.westLon)).toBe(true);
      expect(Number.isFinite(pt.eastLon)).toBe(true);
      expect(pt.westLon).toBeGreaterThanOrEqual(-180);
      expect(pt.westLon).toBeLessThanOrEqual(180);
      expect(pt.eastLon).toBeGreaterThanOrEqual(-180);
      expect(pt.eastLon).toBeLessThanOrEqual(180);
      expect(pt.centerLon).toBeGreaterThanOrEqual(-180);
      expect(pt.centerLon).toBeLessThanOrEqual(180);

      // Eastward orientation from westLon (finalThirdStart) -> eastLon (Fajr)
      const spanDeg = (pt.eastLon - pt.westLon + 360) % 360;
      expect(spanDeg).toBeGreaterThan(0);
      expect(spanDeg).toBeLessThan(180);

      // Every center point along the meridian curve is inside its active Final Third
      const win = computeNightWindow(pt.lat, pt.centerLon, now);
      expect(win.isInsideFinalThird).toBe(true);
    }

    const equatorPoint = band.meridianCurve.find((p) => p.lat === 0);
    expect(equatorPoint).toBeDefined();
    if (equatorPoint) {
      const eqSpan = (equatorPoint.eastLon - equatorPoint.westLon + 360) % 360;
      expect(eqSpan).toBeCloseTo(2 * band.halfWidthDeg, 6);
    }
  });

  it("validates Date and fajrAngle inputs", () => {
    expect(() => computeActiveFinalThirdBand(new Date("invalid"))).toThrow(RangeError);
    expect(() => computeActiveFinalThirdBand(new Date("2026-12-21T00:00:00Z"), -60)).toThrow(
      RangeError,
    );
  });
});

describe("buildFinalThirdIcs", () => {
  it("emits strict CRLF RFC 5545 output with UTC timestamps, VALARM -PT15M, and deterministic DTSTAMP", () => {
    const win = computeNightWindow(-26.2041, 28.0473, new Date("2026-12-21T15:00:00Z"));
    const icsA = buildFinalThirdIcs("Johannesburg", win, "thl-jhb-20261221");
    const icsB = buildFinalThirdIcs("Johannesburg", win, "thl-jhb-20261221");

    // Pure / deterministic: zero hidden new Date()
    expect(icsA).toBe(icsB);

    // Strict CRLF line endings + trailing CRLF
    expect(icsA.endsWith("\r\n")).toBe(true);
    const stripped = icsA.replace(/\r\n/g, "");
    expect(stripped.includes("\n")).toBe(false);
    expect(stripped.includes("\r")).toBe(false);

    const lines = icsA.split("\r\n").filter((l) => l.length > 0);
    expect(lines[0]).toBe("BEGIN:VCALENDAR");
    expect(lines[lines.length - 1]).toBe("END:VCALENDAR");

    const formatUtc = (d: Date): string => `${d.toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`;

    expect(lines).toContain(`DTSTAMP:${formatUtc(win.maghribUtc)}`);
    expect(lines).toContain(`DTSTART:${formatUtc(win.finalThirdStartUtc)}`);
    expect(lines).toContain(`DTEND:${formatUtc(win.fajrUtc)}`);
    expect(lines).toContain("UID:thl-jhb-20261221");
    expect(lines).toContain("BEGIN:VALARM");
    expect(lines).toContain("ACTION:DISPLAY");
    expect(lines).toContain("TRIGGER:-PT15M");
    expect(lines).toContain("END:VALARM");
  });

  it("escapes backslash, semicolon, comma, and newlines in cityName and uid", () => {
    const win = computeNightWindow(21.4225, 39.8262, new Date("2026-12-21T13:00:00Z"));
    const ics = buildFinalThirdIcs(
      "Makkah; Al-Mukarramah, KSA\nLine2\\end",
      win,
      "uid;with,special\r\nchars\\here",
    );

    // Still strict CRLF everywhere (no raw injected newline in properties)
    const stripped = ics.replace(/\r\n/g, "");
    expect(stripped.includes("\n")).toBe(false);
    expect(stripped.includes("\r")).toBe(false);

    const lines = ics.split("\r\n");
    const summaryLine = lines.find((l) => l.startsWith("SUMMARY:"));
    const uidLine = lines.find((l) => l.startsWith("UID:"));
    expect(summaryLine).toBeDefined();
    expect(summaryLine).toContain("Makkah\\; Al-Mukarramah\\, KSA\\nLine2\\\\end");
    expect(uidLine).toBe("UID:uid\\;with\\,specialchars\\\\here");
  });
});
