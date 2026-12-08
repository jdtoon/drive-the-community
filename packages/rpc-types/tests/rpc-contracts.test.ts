import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  ADAB_DECISION_KINDS,
  ameenRequestSchema,
  DUA_CATEGORIES,
  deleteDuaRequestSchema,
  duaIdSchema,
  type EvaluateSubmissionOutput,
  evaluateSubmissionOutputSchema,
  FLAG_REASONS,
  flagRequestSchema,
  getTelemetrySummaryInputSchema,
  globePresenceSnapshotSchema,
  globeRecentArcSchema,
  latSchema,
  lonSchema,
  lookupReceiptsSchema,
  MODERATION_RESOLUTIONS,
  modDecisionSchema,
  opsSessionResponseSchema,
  regionControlSchema,
  type SubmitDuaResponse,
  sha256HexSchema,
  submitDuaRequestSchema,
  submitDuaResponseSchema,
  telemetryCountsSchema,
} from "../src/index.js";

const SAMPLE_HASH_A = "a".repeat(64);
const SAMPLE_HASH_B = "0123456789abcdef".repeat(4);

function collectTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    if (statSync(fullPath).isDirectory()) {
      results.push(...collectTsFiles(fullPath));
    } else if (entry.endsWith(".ts")) {
      results.push(fullPath);
    }
  }
  return results;
}

describe("common domain constants & primitive schemas", () => {
  it("exports canonical categories, adab decisions, resolutions, and flag reasons", () => {
    expect(DUA_CATEGORIES).toEqual([
      "healing",
      "family",
      "guidance",
      "grief",
      "gratitude",
      "ummah",
      "quiet_struggle",
    ]);
    expect(ADAB_DECISION_KINDS).toEqual([
      "approved",
      "soft_rejected",
      "flagged_review",
      "crisis_intercept",
    ]);
    expect(MODERATION_RESOLUTIONS).toEqual(["approve", "remove", "confirm_crisis_hold"]);
    expect(FLAG_REASONS).toEqual(["inappropriate", "personal_info", "spam", "other"]);
  });

  it("validates duaIdSchema using shard-router prefix invariants", () => {
    expect(duaIdSchema.safeParse("emea_01JABCDEF123456").success).toBe(true);
    expect(duaIdSchema.safeParse("apac_01JABCDEF123456").success).toBe(true);
    expect(duaIdSchema.safeParse("amer_01JABCDEF123456").success).toBe(true);

    expect(duaIdSchema.safeParse("americas_01JABCDEF123456").success).toBe(false);
    expect(duaIdSchema.safeParse("emea_").success).toBe(false);
    expect(duaIdSchema.safeParse("invalid").success).toBe(false);
  });

  it("validates sha256HexSchema and geographic bounds", () => {
    expect(sha256HexSchema.safeParse(SAMPLE_HASH_A).success).toBe(true);
    expect(sha256HexSchema.safeParse(SAMPLE_HASH_B).success).toBe(true);
    expect(sha256HexSchema.safeParse("a".repeat(63)).success).toBe(false);
    expect(sha256HexSchema.safeParse("z".repeat(64)).success).toBe(false);

    expect(latSchema.safeParse(-90).success).toBe(true);
    expect(latSchema.safeParse(90).success).toBe(true);
    expect(latSchema.safeParse(-90.1).success).toBe(false);
    expect(latSchema.safeParse(90.1).success).toBe(false);

    expect(lonSchema.safeParse(-180).success).toBe(true);
    expect(lonSchema.safeParse(180).success).toBe(true);
    expect(lonSchema.safeParse(-180.1).success).toBe(false);
    expect(lonSchema.safeParse(180.1).success).toBe(false);
  });
});

describe("HTTP request Zod schemas", () => {
  it("validates submitDuaRequestSchema with defaults and rejections", () => {
    const minimal = submitDuaRequestSchema.parse({
      category: "healing",
      text: "  Ya Allah grant my mother shifa and peace.  ",
    });
    expect(minimal.cityLabel).toBe("Somewhere on Earth");
    expect(minimal.text).toBe("Ya Allah grant my mother shifa and peace.");

    const full = submitDuaRequestSchema.safeParse({
      category: "ummah",
      text: "Ya Allah bring relief to those awake in the last third.",
      cityId: "makkah",
      cityLabel: "Makkah",
      lat: 21.4225,
      lon: 39.8262,
    });
    expect(full.success).toBe(true);

    expect(submitDuaRequestSchema.safeParse({ category: "healing", text: "   " }).success).toBe(
      false,
    );
    expect(
      submitDuaRequestSchema.safeParse({ category: "healing", text: "a".repeat(501) }).success,
    ).toBe(false);
    expect(
      submitDuaRequestSchema.safeParse({ category: "invalid", text: "Ya Allah grant ease" })
        .success,
    ).toBe(false);
    expect(
      submitDuaRequestSchema.safeParse({
        category: "guidance",
        text: "Ya Allah guide us.",
        lon: 181,
      }).success,
    ).toBe(false);
  });

  it("validates ameenRequestSchema, flagRequestSchema, lookupReceiptsSchema & deleteDuaRequestSchema", () => {
    expect(ameenRequestSchema.safeParse({}).success).toBe(true);
    expect(
      ameenRequestSchema.safeParse({
        watcherCityLabel: "Jakarta",
        watcherLat: -6.2088,
        watcherLon: 106.8456,
      }).success,
    ).toBe(true);
    expect(ameenRequestSchema.safeParse({ watcherLat: 95 }).success).toBe(false);
    expect(ameenRequestSchema.safeParse({ watcherLon: -185 }).success).toBe(false);

    for (const reason of FLAG_REASONS) {
      expect(flagRequestSchema.safeParse({ reason }).success).toBe(true);
    }
    expect(flagRequestSchema.safeParse({ reason: "dislike" }).success).toBe(false);

    expect(lookupReceiptsSchema.safeParse({ receiptHashes: [SAMPLE_HASH_A] }).success).toBe(true);
    expect(lookupReceiptsSchema.safeParse({ receiptHashes: [] }).success).toBe(false);
    expect(
      lookupReceiptsSchema.safeParse({
        receiptHashes: Array.from({ length: 51 }, () => SAMPLE_HASH_A),
      }).success,
    ).toBe(false);
    expect(lookupReceiptsSchema.safeParse({ receiptHashes: ["not-a-hash"] }).success).toBe(false);

    expect(deleteDuaRequestSchema.safeParse({ receiptHash: SAMPLE_HASH_B }).success).toBe(true);
    expect(deleteDuaRequestSchema.safeParse({ receiptHash: "short" }).success).toBe(false);
  });

  it("validates modDecisionSchema and regionControlSchema", () => {
    expect(
      modDecisionSchema.safeParse({
        duaId: "emea_01JABCDEF123456",
        shard: "emea",
        resolution: "approve",
        reasonNote: "Reviewed and verified as sincere supplication.",
      }).success,
    ).toBe(true);
    expect(
      modDecisionSchema.safeParse({
        duaId: "bad_id",
        shard: "emea",
        resolution: "approve",
        reasonNote: "Valid note",
      }).success,
    ).toBe(false);
    expect(
      modDecisionSchema.safeParse({
        duaId: "emea_01JABCDEF123456",
        shard: "emea",
        resolution: "delete_all",
        reasonNote: "Valid note",
      }).success,
    ).toBe(false);
    expect(
      modDecisionSchema.safeParse({
        duaId: "emea_01JABCDEF123456",
        shard: "emea",
        resolution: "remove",
        reasonNote: "no",
      }).success,
    ).toBe(false);

    expect(
      regionControlSchema.safeParse({
        slowMode: true,
        paused: false,
        reasonNote: "Temporary flood mitigation during peak traffic.",
      }).success,
    ).toBe(true);
    expect(
      regionControlSchema.safeParse({
        slowMode: "yes",
        paused: false,
        reasonNote: "Valid reason note",
      }).success,
    ).toBe(false);
    expect(
      regionControlSchema.safeParse({
        slowMode: false,
        paused: true,
        reasonNote: "abc",
      }).success,
    ).toBe(false);
  });
});

describe("EvaluateSubmissionOutput & SubmitDuaResponse 4-variant unions", () => {
  it("parses all 4 EvaluateSubmissionOutput variants and strips text/receiptToken on rejections", () => {
    const variants: readonly EvaluateSubmissionOutput[] = [
      {
        kind: "approved",
        normalizedText: "Ya Allah grant ease and mercy to all.",
        reasonCode: "OK",
        ruleOrModelVersion: "adab-rules-v1.0.0",
      },
      {
        kind: "flagged_review",
        normalizedText: "Ya Allah resolve this difficult matter for us.",
        reasonCode: "BORDERLINE_REVIEW",
        ruleOrModelVersion: "workers-ai-v1",
        auditEventId: "evt_01JXYZ",
      },
      {
        kind: "soft_rejected",
        reasonCode: "PII_EMAIL",
        guidance: "Please remove personal email addresses before sharing.",
        ruleOrModelVersion: "adab-rules-v1.0.0",
      },
      {
        kind: "crisis_intercept",
        reasonCode: "CRISIS_KEYWORD_MATCH",
        ruleOrModelVersion: "adab-rules-v1.0.0",
      },
    ];

    const seen = new Set<string>();
    for (const item of variants) {
      const parsed = evaluateSubmissionOutputSchema.parse({
        ...item,
        text: "should-be-stripped",
        receiptToken: "should-be-stripped",
      });
      seen.add(parsed.kind);

      switch (parsed.kind) {
        case "approved":
          expect(parsed.normalizedText.length).toBeGreaterThanOrEqual(10);
          break;
        case "flagged_review":
          expect(parsed.auditEventId).toBe("evt_01JXYZ");
          break;
        case "soft_rejected":
          expect("normalizedText" in parsed).toBe(false);
          expect("text" in parsed).toBe(false);
          expect("receiptToken" in parsed).toBe(false);
          break;
        case "crisis_intercept":
          expect("normalizedText" in parsed).toBe(false);
          expect("text" in parsed).toBe(false);
          expect("receiptToken" in parsed).toBe(false);
          break;
      }
    }
    expect(seen).toEqual(new Set(ADAB_DECISION_KINDS));
  });

  it("parses all 4 SubmitDuaResponse variants and keeps soft_rejected/crisis_intercept free of text & receiptToken", () => {
    const responses: readonly SubmitDuaResponse[] = [
      {
        status: "approved",
        duaId: "emea_01JABCDEF123456",
        shard: "emea",
        receiptToken: "tok_0123456789abcdef",
        expiresAt: "2026-12-10T05:00:00.000Z",
      },
      {
        status: "flagged_review",
        duaId: "apac_01JABCDEF123456",
        shard: "apac",
        receiptToken: "tok_fedcba9876543210",
        message: "Held privately for gentle review before public display.",
      },
      {
        status: "soft_rejected",
        reasonCode: "URL_DISALLOWED",
        guidance: "Please remove links before sharing your dua.",
      },
      {
        status: "crisis_intercept",
        reasonCode: "CRISIS_KEYWORD_MATCH",
      },
    ];

    const seen = new Set<string>();
    for (const resp of responses) {
      const parsed = submitDuaResponseSchema.parse({
        ...resp,
        text: "secret-plaintext-never-returned",
      });
      seen.add(parsed.status);

      switch (parsed.status) {
        case "approved":
          expect(parsed.receiptToken.length).toBeGreaterThanOrEqual(16);
          break;
        case "flagged_review":
          expect(parsed.receiptToken.length).toBeGreaterThanOrEqual(16);
          break;
        case "soft_rejected":
          expect("text" in parsed).toBe(false);
          expect("receiptToken" in parsed).toBe(false);
          break;
        case "crisis_intercept":
          expect("text" in parsed).toBe(false);
          expect("receiptToken" in parsed).toBe(false);
          break;
      }
    }
    expect(seen).toEqual(new Set(ADAB_DECISION_KINDS));
  });
});

describe("NightHub globe recent arcs & snapshot schemas", () => {
  it("validates globeRecentArcSchema and strips extraneous fields", () => {
    const parsed = globeRecentArcSchema.parse({
      type: "dua",
      fromCity: "Makkah",
      fromLat: 21.4225,
      fromLon: 39.8262,
      toCity: "Cairo",
      toLat: 30.0444,
      toLon: 31.2357,
      ts: "2026-12-08T03:00:00.000Z",
      text: "should-be-stripped",
    });

    expect(parsed).toEqual({
      type: "dua",
      fromCity: "Makkah",
      fromLat: 21.4225,
      fromLon: 39.8262,
      toCity: "Cairo",
      toLat: 30.0444,
      toLon: 31.2357,
      ts: "2026-12-08T03:00:00.000Z",
    });
    expect("text" in parsed).toBe(false);

    expect(
      globeRecentArcSchema.safeParse({
        type: "other",
        fromCity: "Makkah",
        fromLat: 21.4225,
        fromLon: 39.8262,
        toCity: "Cairo",
        toLat: 30.0444,
        toLon: 31.2357,
        ts: "2026-12-08T03:00:00.000Z",
      }).success,
    ).toBe(false);
  });

  it("supports globePresenceSnapshotSchema with or without recentArcs and caps at 36", () => {
    const legacySnapshot = globePresenceSnapshotSchema.safeParse({
      totalLightsAwake: 42,
      activeCitiesCount: 1,
      beacons: [
        {
          cityLabel: "Makkah",
          shard: "emea",
          lat: 21.4225,
          lon: 39.8262,
          activeCount: 12,
        },
      ],
      recentArcsCount: 0,
      updatedAt: "2026-12-08T03:00:00.000Z",
    });
    expect(legacySnapshot.success).toBe(true);

    const sampleArc = {
      type: "ameen" as const,
      fromCity: "Jakarta",
      fromLat: -6.2088,
      fromLon: 106.8456,
      toCity: "Makkah",
      toLat: 21.4225,
      toLon: 39.8262,
      ts: "2026-12-08T03:01:00.000Z",
    };

    const withArcs = globePresenceSnapshotSchema.safeParse({
      totalLightsAwake: 42,
      activeCitiesCount: 1,
      beacons: [],
      recentArcsCount: 1,
      recentArcs: [sampleArc],
      updatedAt: "2026-12-08T03:01:00.000Z",
    });
    expect(withArcs.success).toBe(true);

    const oversized = globePresenceSnapshotSchema.safeParse({
      totalLightsAwake: 42,
      activeCitiesCount: 1,
      beacons: [],
      recentArcsCount: 37,
      recentArcs: Array.from({ length: 37 }, () => sampleArc),
      updatedAt: "2026-12-08T03:01:00.000Z",
    });
    expect(oversized.success).toBe(false);
  });
});

describe("Ops telemetry & session schemas", () => {
  it("validates telemetryCountsSchema, getTelemetrySummaryInputSchema & opsSessionResponseSchema", () => {
    expect(getTelemetrySummaryInputSchema.safeParse({}).success).toBe(true);
    expect(getTelemetrySummaryInputSchema.safeParse({ shard: "emea" }).success).toBe(true);
    expect(getTelemetrySummaryInputSchema.safeParse({ shard: "bad" }).success).toBe(false);

    expect(
      telemetryCountsSchema.safeParse({
        approved: 12,
        softRejected: 3,
        flaggedReview: 2,
        crisisIntercept: 1,
        modApprove: 1,
        modRemove: 1,
        modCrisisHold: 0,
        windowStartIso: "2026-12-07T03:00:00.000Z",
        windowEndIso: "2026-12-08T03:00:00.000Z",
      }).success,
    ).toBe(true);

    expect(
      telemetryCountsSchema.safeParse({
        approved: -1,
        softRejected: 0,
        flaggedReview: 0,
        crisisIntercept: 0,
        modApprove: 0,
        modRemove: 0,
        modCrisisHold: 0,
        windowStartIso: "2026-12-07T03:00:00.000Z",
        windowEndIso: "2026-12-08T03:00:00.000Z",
      }).success,
    ).toBe(false);

    expect(
      opsSessionResponseSchema.safeParse({
        authenticated: true,
        role: "moderator",
        subjectLabel: "mod_7565ed13",
      }).success,
    ).toBe(true);
    expect(
      opsSessionResponseSchema.safeParse({
        authenticated: true,
        role: "auditor",
        subjectLabel: "aud_12345678",
      }).success,
    ).toBe(true);
    expect(
      opsSessionResponseSchema.safeParse({
        authenticated: false,
        role: "moderator",
        subjectLabel: "mod_1",
      }).success,
    ).toBe(false);
  });
});

describe("@final-third/rpc-types purity invariants", () => {
  it("contains zero Date.now(), new Date(), Math.random(), or fetch() calls in src/**", () => {
    const testsDir = dirname(fileURLToPath(import.meta.url));
    const srcDir = join(testsDir, "..", "src");
    const files = collectTsFiles(srcDir);

    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const content = readFileSync(file, "utf8");
      expect(content).not.toMatch(/\bDate\.now\b/);
      expect(content).not.toMatch(/\bnew\s+Date\b/);
      expect(content).not.toMatch(/\bMath\.random\b/);
      expect(content).not.toMatch(/\bfetch\s*\(/);
    }
  });
});
