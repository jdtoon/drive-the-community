import { describe, expect, it } from "vitest";
import {
  DUA_MAX_LENGTH,
  DUA_MIN_LENGTH,
  preFilterDua,
  type SoftRejectReason,
} from "../src/index.js";
import { GOLDEN_FIXTURES } from "./fixtures.js";

describe("@final-third/adab-rules golden fixture matrix", () => {
  it("contains at least 35 distinct fixture cases across all required categories", () => {
    expect(GOLDEN_FIXTURES.length).toBeGreaterThanOrEqual(35);
    expect(DUA_MIN_LENGTH).toBe(10);
    expect(DUA_MAX_LENGTH).toBe(180);

    const ids = new Set(GOLDEN_FIXTURES.map((f) => f.id));
    expect(ids.size).toBe(GOLDEN_FIXTURES.length);

    const sincereCount = GOLDEN_FIXTURES.filter((f) => f.category === "sincere_pass").length;
    expect(sincereCount).toBeGreaterThanOrEqual(10);
  });

  it.each(GOLDEN_FIXTURES)("$id -> $expectedKind ($expectedReasonCode)", (fixture) => {
    const outcome = preFilterDua(fixture.input);
    expect(outcome.kind).toBe(fixture.expectedKind);

    if (outcome.kind === "pass") {
      expect(outcome.normalizedText.length).toBeGreaterThanOrEqual(DUA_MIN_LENGTH);
      expect(outcome.normalizedText.length).toBeLessThanOrEqual(DUA_MAX_LENGTH);
      if (fixture.expectedNormalizedText !== undefined) {
        expect(outcome.normalizedText).toBe(fixture.expectedNormalizedText);
      }
    } else if (outcome.kind === "soft_reject") {
      expect(outcome.reasonCode).toBe(fixture.expectedReasonCode);
      expect(outcome.guidance.trim().length).toBeGreaterThan(15);
      expect(outcome.guidance.toLowerCase()).toMatch(/nothing was saved|not saved/);
    } else {
      expect(outcome.reasonCode).toBe("CRISIS_KEYWORD_MATCH");
    }
  });

  it("provides warm, non-judgmental guidance mentioning nothing was saved for every SoftRejectReason", () => {
    const observedReasons = new Set<SoftRejectReason>();
    for (const fixture of GOLDEN_FIXTURES) {
      const outcome = preFilterDua(fixture.input);
      if (outcome.kind === "soft_reject") {
        observedReasons.add(outcome.reasonCode);
        expect(outcome.guidance).not.toMatch(/banned|violated|stupid|idiot|illegal/i);
        expect(outcome.guidance.toLowerCase()).toMatch(/nothing was saved|not saved/);
      }
    }

    expect(observedReasons).toEqual(
      new Set<SoftRejectReason>([
        "TOO_SHORT",
        "TOO_LONG",
        "CONTAINS_LINK_OR_HANDLE",
        "CONTAINS_PII",
        "COMMERCIAL_OR_SPAM",
        "PROFANITY_OR_ABUSE",
      ]),
    );
  });
});
