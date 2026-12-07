import { describe, expect, it } from "vitest";
import { DUA_MAX_LENGTH, preFilterDua } from "../src/index.js";
import { matchesContactPii, matchesLinkOrHandle } from "../src/patterns.js";

describe("@final-third/adab-rules adversarial & ReDoS regression suite", () => {
  it("handles 50KB pathological inputs through preFilterDua within <= 25ms", () => {
    const cases: readonly (readonly [string, string, "TOO_SHORT" | "TOO_LONG" | "CRISIS"])[] = [
      ["a".repeat(50_000), "50KB repeating char", "TOO_LONG"],
      [" ".repeat(50_000), "50KB spaces", "TOO_SHORT"],
      ["\u200B".repeat(50_000), "50KB zero-width spaces", "TOO_SHORT"],
      ["a ".repeat(25_000), "50KB alternating char-space", "TOO_LONG"],
      ["1-".repeat(25_000), "50KB digit-dash", "TOO_LONG"],
      [`https://${"a.".repeat(24_000)}!`, "50KB near-match URL", "TOO_LONG"],
      [`a@${"ab.".repeat(16_000)}!`, "50KB near-match email", "TOO_LONG"],
      [`${"(".repeat(12_500)}@user${")".repeat(12_500)}`, "50KB nested parens", "TOO_LONG"],
      [
        `${"اللَّهُمَّ peace \u200F\u200E".repeat(3_000)}`,
        "50KB mixed RTL/LTR Arabic + Latin",
        "TOO_LONG",
      ],
      [`${"a ".repeat(25_000)}kill myself`, "50KB trailing crisis", "CRISIS"],
    ];

    // Warm up JIT
    preFilterDua("warmup sincere supplication");

    for (const [input, _label, expected] of cases) {
      const start = performance.now();
      const outcome = preFilterDua(input);
      const elapsedMs = performance.now() - start;

      expect(elapsedMs).toBeLessThanOrEqual(25);
      if (expected === "CRISIS") {
        expect(outcome.kind).toBe("crisis_intercept");
      } else {
        expect(outcome.kind).toBe("soft_reject");
        if (outcome.kind === "soft_reject") {
          expect(outcome.reasonCode).toBe(expected);
        }
      }
    }
  });

  it("keeps 180-char near-matching inputs well under 1ms average", () => {
    const worst180 = [
      "1-".repeat(90),
      "a.".repeat(90),
      `a@${"ab.".repeat(58)}!`,
      `https://${"a.".repeat(85)}!`,
      `DE89 ${"1234 ".repeat(35)}`,
    ];

    for (const sample of worst180) {
      expect(sample.length).toBeLessThanOrEqual(DUA_MAX_LENGTH);
      preFilterDua(sample);
    }

    const iterations = 100;
    const start = performance.now();
    for (let i = 0; i < iterations; i += 1) {
      for (const sample of worst180) {
        preFilterDua(sample);
      }
    }
    const avgMs = (performance.now() - start) / (iterations * worst180.length);
    expect(avgMs).toBeLessThan(1);
  });

  it("keeps internal pattern matchers linear-time (zero ReDoS) on 50KB near-matching inputs", () => {
    const digitDash50k = "1-".repeat(25_000);
    const urlDots50k = `https://${"a.".repeat(24_000)}!`;

    const t0 = performance.now();
    matchesContactPii(digitDash50k);
    const piiElapsedMs = performance.now() - t0;

    const t1 = performance.now();
    matchesLinkOrHandle(urlDots50k);
    const linkElapsedMs = performance.now() - t1;

    expect(piiElapsedMs).toBeLessThan(50);
    expect(linkElapsedMs).toBeLessThan(50);
  });

  it("catches zero-width and fullwidth obfuscation while preserving boundary sincere duas", () => {
    expect(preFilterDua("k\u200Bill myself tonight").kind).toBe("crisis_intercept");
    expect(preFilterDua("suicide").kind).toBe("crisis_intercept");
    expect(preFilterDua("\uff2b\uff49\uff4c\uff4c \uff4d\uff59\uff53\uff45\uff4c\uff46").kind).toBe(
      "crisis_intercept",
    );

    expect(preFilterDua("Call 082\u200B123\u200B4567 tonight")).toMatchObject({
      kind: "soft_reject",
      reasonCode: "CONTAINS_PII",
    });
    expect(preFilterDua("Call me ０８２１２３４５６７ tonight")).toMatchObject({
      kind: "soft_reject",
      reasonCode: "CONTAINS_PII",
    });
    expect(preFilterDua("Visit https\u200B://evil.com tonight")).toMatchObject({
      kind: "soft_reject",
      reasonCode: "CONTAINS_LINK_OR_HANDLE",
    });

    expect(preFilterDua("Pray for (@user) tonight please.")).toMatchObject({
      kind: "soft_reject",
      reasonCode: "CONTAINS_LINK_OR_HANDLE",
    });
    expect(preFilterDua("Reach out on tg:@user tonight please.")).toMatchObject({
      kind: "soft_reject",
      reasonCode: "CONTAINS_LINK_OR_HANDLE",
    });

    expect(preFilterDua("Grant ease").kind).toBe("pass");
    expect(preFilterDua("يَا رَبِّي").kind).toBe("pass");
    expect(preFilterDua("🤲".repeat(90)).kind).toBe("pass");
    expect(preFilterDua("Grant mercy to my grandfather born in 1999 please.").kind).toBe("pass");
    expect(preFilterDua("O Allah protect me from hellfire and grant my father shifa").kind).toBe(
      "pass",
    );
    expect(preFilterDua("Please help my sister through grief").kind).toBe("pass");
  });

  it("rejects Arabic-Indic and Extended Arabic-Indic 8+ digit phone numbers as CONTAINS_PII while allowing 4-digit years", () => {
    expect(preFilterDua("اتصل بي على ١٢٣٤٥٦٧٨٩٠ الليلة")).toMatchObject({
      kind: "soft_reject",
      reasonCode: "CONTAINS_PII",
    });
    expect(preFilterDua("اتصل بي على ۱۲۳۴۵۶۷۸۹۰ الليلة")).toMatchObject({
      kind: "soft_reject",
      reasonCode: "CONTAINS_PII",
    });
    expect(preFilterDua("اللهم بارك لنا في عام ٢٠٢٦ وارزقنا العافية").kind).toBe("pass");
  });
});
