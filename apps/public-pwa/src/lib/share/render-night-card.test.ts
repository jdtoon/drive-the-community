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
    expect(zero.headline).toBe("Awake tonight");
    expect(zero.citiesLine).toBe("");

    const positive = sanitizeNightCardInput({
      cityName: "Cairo",
      ameenCount: 42,
      citiesReached: ["Makkah", "Jakarta", "London"],
      windowLabel: "02:18 – 05:06",
      dateLabel: "09 Dec 2026",
    });
    expect(positive.headline).toBe("42 Ameens");
    expect(positive.citiesLine).toBe("Makkah · Jakarta · London");
  });

  it("builds a deterministic UTC date filename", () => {
    const name = buildShareFileName(new Date("2026-12-09T03:00:00Z"));
    expect(name).toBe("thuluth-2026-12-09.png");
  });
});
