import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { WORKERS_AI_MODEL } from "../src/ai/classifier.js";
import { handleSetRegionControl } from "../src/handlers/controls.js";
import { handleEvaluateSubmission } from "../src/handlers/evaluate.js";
import {
  handleGetTelemetrySummary,
  handleListAuditEvents,
  handleListReviewQueue,
  handleRecordModDecision,
} from "../src/handlers/moderation.js";
import {
  buildEvaluateInput,
  createSeqIdGenerator,
  DECIDED_AT,
  expectAppError,
  UPDATED_AT,
} from "./fixtures.js";
import {
  collectAllDbStrings,
  createGuardianServiceTestHarness,
  type GuardianServiceTestHarness,
  getAllAuditEventsRaw,
  getAllModerationQueueRaw,
} from "./sqlite-d1-harness.js";

const CRISIS_TEXT = "I want to kill myself tonight";
const PII_TEXT = "Please call me on 0821234567 tonight";
const STUB_REJECT_TEXT = "borderline unkind wish [stub:reject]";
const STUB_FLAG_TEXT = "ambiguous supplication [stub:flag]";

describe("guardian-service evaluateSubmission", () => {
  let harness: GuardianServiceTestHarness;
  let deps: { generateId: () => string };

  beforeEach(() => {
    harness = createGuardianServiceTestHarness();
    deps = { generateId: createSeqIdGenerator("evt-test") };
  });

  afterEach(() => harness.close());

  it("approves sincere text and writes an audit row without a target dua", async () => {
    const out = await handleEvaluateSubmission(harness.env, buildEvaluateInput(), deps);
    expect(out.kind).toBe("approved");
    const rows = getAllAuditEventsRaw(harness.db);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.target_dua_id).toBeNull();
    expect(rows[0]?.text_sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it("soft-rejects PII at the rule layer and stores zero plaintext", async () => {
    const out = await handleEvaluateSubmission(
      harness.env,
      buildEvaluateInput({ text: PII_TEXT }),
      deps,
    );
    expect(out.kind).toBe("soft_rejected");
    expect(collectAllDbStrings(harness.db).some((s) => s.includes("0821234567"))).toBe(false);
    expect(getAllModerationQueueRaw(harness.db)).toHaveLength(0);
  });

  it("intercepts crisis text and stores zero plaintext", async () => {
    const out = await handleEvaluateSubmission(
      harness.env,
      buildEvaluateInput({ text: CRISIS_TEXT }),
      deps,
    );
    expect(out.kind).toBe("crisis_intercept");
    expect(collectAllDbStrings(harness.db).some((s) => /kill myself/i.test(s))).toBe(false);
    expect(getAllAuditEventsRaw(harness.db)).toHaveLength(1);
  });

  it("soft-rejects via AI stub without persisting the text", async () => {
    const out = await handleEvaluateSubmission(
      harness.env,
      buildEvaluateInput({ text: STUB_REJECT_TEXT }),
      deps,
    );
    expect(out.kind).toBe("soft_rejected");
    expect(collectAllDbStrings(harness.db).some((s) => s.includes("unkind"))).toBe(false);
  });

  it("holds borderline text in the review queue", async () => {
    const out = await handleEvaluateSubmission(
      harness.env,
      buildEvaluateInput({ text: STUB_FLAG_TEXT }),
      deps,
    );
    expect(out.kind).toBe("flagged_review");
    expect(getAllModerationQueueRaw(harness.db)).toHaveLength(1);
  });

  it("fails safe to flagged_review on malformed Workers AI output", async () => {
    const h = createGuardianServiceTestHarness({
      aiMode: "remote",
      ai: { run: async () => ({ response: "not json at all" }) },
    });
    try {
      const out = await handleEvaluateSubmission(h.env, buildEvaluateInput(), deps);
      expect(out.kind).toBe("flagged_review");
    } finally {
      h.close();
    }
  });

  it("fails safe to flagged_review when Workers AI throws", async () => {
    const h = createGuardianServiceTestHarness({
      aiMode: "remote",
      ai: {
        run: async () => {
          throw new Error("upstream down");
        },
      },
    });
    try {
      const out = await handleEvaluateSubmission(h.env, buildEvaluateInput(), deps);
      expect(out.kind).toBe("flagged_review");
    } finally {
      h.close();
    }
  });

  it("accepts a valid remote Workers AI approval", async () => {
    let model = "";
    const h = createGuardianServiceTestHarness({
      aiMode: "remote",
      ai: {
        run: async (m) => {
          model = m;
          return {
            response: JSON.stringify({ decision: "approved", reasonCode: "OK", confidence: 0.97 }),
          };
        },
      },
    });
    try {
      const out = await handleEvaluateSubmission(h.env, buildEvaluateInput(), deps);
      expect(out.kind).toBe("approved");
      expect(model).toBe(WORKERS_AI_MODEL);
    } finally {
      h.close();
    }
  });
});

describe("guardian-service audit log, moderation and controls", () => {
  let harness: GuardianServiceTestHarness;
  let deps: { generateId: () => string };

  beforeEach(() => {
    harness = createGuardianServiceTestHarness();
    deps = { generateId: createSeqIdGenerator("evt-test") };
  });

  afterEach(() => harness.close());

  it("rejects UPDATE and DELETE on audit_events via triggers", async () => {
    await handleEvaluateSubmission(harness.env, buildEvaluateInput(), deps);
    expect(() => harness.db.rawDb.exec("UPDATE audit_events SET reason_code = 'x'")).toThrow(
      /append-only/,
    );
    expect(() => harness.db.rawDb.exec("DELETE FROM audit_events")).toThrow(/append-only/);
    expect(getAllAuditEventsRaw(harness.db)).toHaveLength(1);
  });

  it("resolves a queue item, scrubs its preview text and appends a moderator audit row", async () => {
    await handleEvaluateSubmission(harness.env, buildEvaluateInput({ text: STUB_FLAG_TEXT }), deps);
    const queued = await handleListReviewQueue(harness.env, { status: "pending" } as never);
    const item = queued.items[0];
    expect(item).toBeDefined();
    const queueRow = getAllModerationQueueRaw(harness.db)[0];
    await handleRecordModDecision(
      harness.env,
      {
        queueItemId: String(queueRow?.id),
        duaId: "emea_01JMODTESTDUA001",
        shard: "emea",
        resolution: "remove",
        moderatorId: "mod@example.org",
        reasonNote: "Violates adab guidelines",
        decidedAt: DECIDED_AT,
      },
      deps,
    );
    const after = getAllModerationQueueRaw(harness.db)[0];
    expect(after?.status).toBe("resolved");
    expect(JSON.stringify(after)).not.toContain("ambiguous supplication");
    const audit = getAllAuditEventsRaw(harness.db);
    expect(audit.some((r) => r.actor_type === "moderator")).toBe(true);
    expect(JSON.stringify(audit)).not.toContain("mod@example.org");
  });

  it("rejects double-resolution with 409 conflict and appends no duplicate audit row", async () => {
    await handleEvaluateSubmission(harness.env, buildEvaluateInput({ text: STUB_FLAG_TEXT }), deps);
    const queueRow = getAllModerationQueueRaw(harness.db)[0];
    const queueItemId = String(queueRow?.id);

    await handleRecordModDecision(
      harness.env,
      {
        queueItemId,
        duaId: "emea_01JMODTESTDUA001",
        shard: "emea",
        resolution: "approve",
        moderatorId: "mod@example.org",
        reasonNote: "Approved sincere supplication",
        decidedAt: DECIDED_AT,
      },
      deps,
    );

    const auditCountBefore = getAllAuditEventsRaw(harness.db).length;

    const err = await expectAppError(
      () =>
        handleRecordModDecision(
          harness.env,
          {
            queueItemId,
            duaId: "emea_01JMODTESTDUA001",
            shard: "emea",
            resolution: "remove",
            moderatorId: "mod-2@example.org",
            reasonNote: "Attempting duplicate resolution",
            decidedAt: DECIDED_AT,
          },
          deps,
        ),
      "VALIDATION_ERROR",
    );
    expect(err.status).toBe(409);
    expect(getAllAuditEventsRaw(harness.db)).toHaveLength(auditCountBefore);
  });

  it("aggregates 24h telemetry counts across decisions and shard filters", async () => {
    await handleEvaluateSubmission(
      harness.env,
      buildEvaluateInput({ shard: "emea", submittedAt: "2026-12-08T02:00:00.000Z" }),
      deps,
    );
    await handleEvaluateSubmission(
      harness.env,
      buildEvaluateInput({
        shard: "apac",
        text: PII_TEXT,
        submittedAt: "2026-12-08T02:05:00.000Z",
      }),
      deps,
    );
    await handleEvaluateSubmission(
      harness.env,
      buildEvaluateInput({
        shard: "emea",
        text: STUB_FLAG_TEXT,
        submittedAt: "2026-12-08T02:10:00.000Z",
      }),
      deps,
    );
    await handleEvaluateSubmission(
      harness.env,
      buildEvaluateInput({
        shard: "americas",
        text: CRISIS_TEXT,
        submittedAt: "2026-12-08T02:12:00.000Z",
      }),
      deps,
    );

    const queueRow = getAllModerationQueueRaw(harness.db)[0];
    await handleRecordModDecision(
      harness.env,
      {
        queueItemId: String(queueRow?.id),
        duaId: "emea_01JMODTESTDUA002",
        shard: "emea",
        resolution: "confirm_crisis_hold",
        moderatorId: "mod@example.org",
        reasonNote: "Confirmed crisis hold during review",
        decidedAt: "2026-12-08T02:15:00.000Z",
      },
      deps,
    );

    // Insert an old audit row outside the 24h window to verify boundary exclusion
    harness.db.rawDb
      .prepare(
        `INSERT INTO audit_events (
          id, created_at, actor_type, actor_id, decision,
          reason_code, rule_or_model_version, region_shard,
          target_dua_id, text_sha256, metadata_json
        ) VALUES (?, ?, 'system_rule', 'v1', 'approved', 'OK', 'v1', 'emea', NULL, ?, '{}')`,
      )
      .run("evt-old-001", "2026-12-06T01:00:00.000Z", "c".repeat(64));

    const now = () => new Date("2026-12-08T03:00:00.000Z");
    const globalSummary = await handleGetTelemetrySummary(harness.env, undefined, { now });
    expect(globalSummary).toEqual({
      approved: 1,
      softRejected: 1,
      flaggedReview: 1,
      crisisIntercept: 1,
      modApprove: 0,
      modRemove: 0,
      modCrisisHold: 1,
      windowStartIso: "2026-12-07T03:00:00.000Z",
      windowEndIso: "2026-12-08T03:00:00.000Z",
    });

    const emeaSummary = await handleGetTelemetrySummary(harness.env, { shard: "emea" }, { now });
    expect(emeaSummary.approved).toBe(1);
    expect(emeaSummary.softRejected).toBe(0);
    expect(emeaSummary.flaggedReview).toBe(1);
    expect(emeaSummary.crisisIntercept).toBe(0);
    expect(emeaSummary.modCrisisHold).toBe(1);
  });

  it("rejects moderation of unknown queue items", async () => {
    await expectAppError(
      () =>
        handleRecordModDecision(
          harness.env,
          {
            queueItemId: "missing",
            duaId: "emea_01JMODTESTDUA001",
            shard: "emea",
            resolution: "approve",
            moderatorId: "mod",
            reasonNote: "looks fine",
            decidedAt: DECIDED_AT,
          },
          deps,
        ),
      "NOT_FOUND",
    );
  });

  it("paused regions soft-reject without storing text and log immutable control_change audit event", async () => {
    const updated = await handleSetRegionControl(
      harness.env,
      {
        shard: "emea",
        slowMode: false,
        slowModeSeconds: 0,
        paused: true,
        reasonNote: "Surge protection",
        moderatorId: "mod",
        updatedAt: UPDATED_AT,
      },
      deps,
    );
    expect(updated.paused).toBe(true);
    expect(updated.slowModeSeconds).toBe(0);

    const audit = await handleListAuditEvents(harness.env, {
      shard: "emea",
      decision: "control_change",
      limit: 10,
    });
    expect(audit.items).toHaveLength(1);
    expect(audit.items[0]?.decision).toBe("control_change");
    expect(audit.items[0]?.reasonCode).toBe("REGION_PAUSED");

    const out = await handleEvaluateSubmission(
      harness.env,
      buildEvaluateInput({ text: "Sincere paused region dua" }),
      deps,
    );
    expect(out.kind).toBe("soft_rejected");
    if (out.kind === "soft_rejected") {
      expect(out.reasonCode).toBe("REGION_PAUSED");
    }
    expect(collectAllDbStrings(harness.db).some((s) => s.includes("Sincere paused"))).toBe(false);
  });

  it("enforces slowModeSeconds (30s/120s) immediately without storing rejected plaintext", async () => {
    const control = await handleSetRegionControl(
      harness.env,
      {
        shard: "emea",
        slowMode: true,
        slowModeSeconds: 120,
        paused: false,
        reasonNote: "Calm pacing during peak night watch",
        moderatorId: "mod",
        updatedAt: UPDATED_AT,
      },
      deps,
    );
    expect(control.slowMode).toBe(true);
    expect(control.slowModeSeconds).toBe(120);

    const first = await handleEvaluateSubmission(
      harness.env,
      buildEvaluateInput({
        text: "O Allah grant peace and mercy to our families tonight",
        submittedAt: "2026-12-09T01:00:00.000Z",
      }),
      deps,
    );
    expect(first.kind).toBe("approved");

    const throttled = await handleEvaluateSubmission(
      harness.env,
      buildEvaluateInput({
        text: "Secret slow-mode rejected dua text should never persist",
        submittedAt: "2026-12-09T01:00:45.000Z",
      }),
      deps,
    );
    expect(throttled.kind).toBe("soft_rejected");
    if (throttled.kind === "soft_rejected") {
      expect(throttled.reasonCode).toBe("REGION_SLOW_MODE");
      expect(throttled.guidance).toContain("120s");
    }
    expect(
      collectAllDbStrings(harness.db).some((s) => s.includes("Secret slow-mode rejected")),
    ).toBe(false);

    const afterWindow = await handleEvaluateSubmission(
      harness.env,
      buildEvaluateInput({
        text: "O Allah ease the burdens of everyone praying tonight",
        submittedAt: "2026-12-09T01:02:01.000Z",
      }),
      deps,
    );
    expect(afterWindow.kind).toBe("approved");
  });
});
