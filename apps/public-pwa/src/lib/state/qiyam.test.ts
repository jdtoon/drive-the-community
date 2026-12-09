import { computeNightWindow } from "@final-third/solar-math";
import { describe, expect, it } from "vitest";
import { computeFajrArcProgress, createBundledQiyamContent, fetchQiyamContent } from "./qiyam.js";

describe("Quiet Qiyam state helpers", () => {
  it("computes normalized Fajr progress inside the Final Third and at dawn", () => {
    const base = new Date("2026-12-09T01:00:00Z");
    const window = computeNightWindow(-26.2041, 28.0473, base);
    const midpoint = new Date((window.finalThirdStartUtc.getTime() + window.fajrUtc.getTime()) / 2);

    const midState = computeFajrArcProgress(window, "Africa/Johannesburg", midpoint);
    expect(midState.progress).toBeGreaterThan(0.45);
    expect(midState.progress).toBeLessThan(0.55);
    expect(midState.hasDawnArrived).toBe(false);

    const afterFajr = new Date(window.fajrUtc.getTime() + 60_000);
    const dawnState = computeFajrArcProgress(window, "Africa/Johannesburg", afterFajr);
    expect(dawnState.progress).toBe(1);
    expect(dawnState.hasDawnArrived).toBe(true);
    expect(dawnState.remainingLabel).toBe("00:00");
  });

  it("provides 10 bundled Quran passages and Prophetic duas offline", () => {
    const bundled = createBundledQiyamContent();
    expect(bundled.quranPassages.length).toBe(10);
    expect(bundled.propheticDuas.length).toBeGreaterThanOrEqual(5);
    expect(bundled.charityCard).toBeNull();
    expect(bundled.offlineFallback).toBe(true);
  });

  it("falls back cleanly to bundled passages when /api/qiyam/content fails", async () => {
    const failingFetch = (() => Promise.reject(new Error("offline"))) as unknown as typeof fetch;
    const result = await fetchQiyamContent(failingFetch);
    expect(result.offlineFallback).toBe(true);
    expect(result.quranPassages.length).toBe(10);
    expect(result.charityCard).toBeNull();
  });
});
