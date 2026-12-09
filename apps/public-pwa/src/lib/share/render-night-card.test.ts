import { describe, expect, it } from "vitest";
import { buildShareFileName, sanitizeNightCardInput } from "./render-night-card.js";

describe("Zero-PII Night Card sanitizer", () => {
  it("formats zero-Ameen and positive-Ameen milestones cleanly without PII", () => {
    const zero = sanitizeNightCardInput({
      cityName: "Johannesburg",
      ameenCount: 0,
      windowLabel: "02:34 – 04:51",
      dateLabel: "09 Dec 2026",
    });
    expect(zero.headline).toBe("Awake in the quiet third");
    expect(zero.citiesLine).toBe("Johannesburg horizon");

    const positive = sanitizeNightCardInput({
      cityName: "Cairo",
      ameenCount: 42,
      citiesReached: ["Makkah", "Jakarta", "London"],
      windowLabel: "02:18 – 05:06",
      fajrCountdownLabel: "Fajr in 01:12",
      dateLabel: "09 Dec 2026",
    });
    expect(positive.headline).toBe("42 quiet Ameens rising");
    expect(positive.citiesLine).toBe("Across Makkah · Jakarta · London");
    expect(positive.fajrLabel).toBe("Fajr in 01:12");
  });

  it("builds a deterministic UTC date filename", () => {
    const name = buildShareFileName(new Date("2026-12-09T03:00:00Z"));
    expect(name).toBe("final-third-night-card-2026-12-09.png");
  });
});
