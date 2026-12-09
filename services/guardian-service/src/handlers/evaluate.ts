import { ADAB_RULE_VERSION, normalizeDuaText, preFilterDua } from "@final-third/adab-rules";
import { AppError, assertNever } from "@final-third/errors";
import {
  type EvaluateSubmissionInput,
  type EvaluateSubmissionOutput,
  evaluateSubmissionInputSchema,
} from "@final-third/rpc-types";
import { classifyWithWorkersAi } from "../ai/classifier.js";
import { sha256Hex } from "../crypto/hash.js";
import { insertAuditEvent, selectLatestAcceptedSubmissionAt } from "../db/audit.js";
import { normalizeSlowModeSeconds, selectRegionControl } from "../db/controls.js";
import { insertModerationQueueItem } from "../db/queue.js";
import { canonicalizeIsoUtc, parseRpcInput, resolveAuditDb } from "../db/validation.js";
import type { GuardianServiceEnv } from "../env.js";

const DUA_ID_SUFFIX_RE = /^[0-9A-Za-z][0-9A-Za-z-]{5,63}$/;
const REGION_PAUSED_GUIDANCE =
  "Submissions for this region are briefly paused by guardians. Your words were not saved — please try again shortly.";
const REGION_CONTROL_VERSION = "region-control-v1";

export interface EvaluateHandlerDeps {
  readonly generateId: () => string;
}

function generateValidatedId(generateId: () => string): string {
  const id = generateId();
  if (typeof id !== "string" || !DUA_ID_SUFFIX_RE.test(id)) {
    throw AppError.internal("Generated identifier does not satisfy DUA_ID_SUFFIX_RE.");
  }
  return id;
}

export async function handleEvaluateSubmission(
  env: GuardianServiceEnv,
  input: EvaluateSubmissionInput,
  deps: EvaluateHandlerDeps,
): Promise<EvaluateSubmissionOutput> {
  const parsed = parseRpcInput(evaluateSubmissionInputSchema, input, "evaluateSubmission");
  const submittedAt = canonicalizeIsoUtc(parsed.submittedAt);
  const db = resolveAuditDb(env);

  // 1. Region Controls Check (zero plaintext persisted if paused or slow-moded)
  const regionControl = await selectRegionControl(db, parsed.shard);
  if (regionControl !== null && regionControl.paused === 1) {
    return {
      kind: "soft_rejected",
      reasonCode: "REGION_PAUSED",
      guidance: REGION_PAUSED_GUIDANCE,
      ruleOrModelVersion: REGION_CONTROL_VERSION,
    };
  }

  const slowModeSeconds =
    regionControl !== null ? normalizeSlowModeSeconds(regionControl.slow_mode) : 0;
  if (slowModeSeconds > 0) {
    const latestAcceptedAt = await selectLatestAcceptedSubmissionAt(db, parsed.shard);
    if (latestAcceptedAt !== null) {
      const elapsedMs = Date.parse(submittedAt) - Date.parse(latestAcceptedAt);
      if (Number.isFinite(elapsedMs) && elapsedMs < slowModeSeconds * 1000) {
        return {
          kind: "soft_rejected",
          reasonCode: "REGION_SLOW_MODE",
          guidance: `This region is in calm slow-mode (${slowModeSeconds}s pacing). Your words were not saved — please try again in a moment.`,
          ruleOrModelVersion: REGION_CONTROL_VERSION,
        };
      }
    }
  }

  // 2. Layer 1 (@final-third/adab-rules)
  const normalizedText = normalizeDuaText(parsed.text);
  const textSha256 = await sha256Hex(normalizedText);
  const eventId = generateValidatedId(deps.generateId);
  const preFilterOutcome = preFilterDua(parsed.text);

  switch (preFilterOutcome.kind) {
    case "crisis_intercept": {
      await insertAuditEvent(db, {
        id: eventId,
        createdAt: submittedAt,
        actorType: "system_rule",
        actorId: ADAB_RULE_VERSION,
        decision: "crisis_intercept",
        reasonCode: preFilterOutcome.reasonCode,
        ruleOrModelVersion: ADAB_RULE_VERSION,
        shard: parsed.shard,
        targetDuaId: null,
        textSha256,
        metadataJson: JSON.stringify({ category: parsed.category }),
      });

      return {
        kind: "crisis_intercept",
        reasonCode: preFilterOutcome.reasonCode,
        ruleOrModelVersion: ADAB_RULE_VERSION,
      };
    }

    case "soft_reject": {
      await insertAuditEvent(db, {
        id: eventId,
        createdAt: submittedAt,
        actorType: "system_rule",
        actorId: ADAB_RULE_VERSION,
        decision: "soft_rejected",
        reasonCode: preFilterOutcome.reasonCode,
        ruleOrModelVersion: ADAB_RULE_VERSION,
        shard: parsed.shard,
        targetDuaId: null,
        textSha256,
        metadataJson: JSON.stringify({ category: parsed.category }),
      });

      return {
        kind: "soft_rejected",
        reasonCode: preFilterOutcome.reasonCode,
        guidance: preFilterOutcome.guidance,
        ruleOrModelVersion: ADAB_RULE_VERSION,
      };
    }

    case "pass":
      break;

    default:
      return assertNever(preFilterOutcome);
  }

  // 3. Layer 2 (Workers AI Classifier)
  const aiDecision = await classifyWithWorkersAi(
    env,
    preFilterOutcome.normalizedText,
    parsed.category,
  );

  await insertAuditEvent(db, {
    id: eventId,
    createdAt: submittedAt,
    actorType: "workers_ai",
    actorId: aiDecision.ruleOrModelVersion,
    decision: aiDecision.kind,
    reasonCode: aiDecision.reasonCode,
    ruleOrModelVersion: aiDecision.ruleOrModelVersion,
    shard: parsed.shard,
    targetDuaId: null,
    textSha256,
    metadataJson: JSON.stringify({
      confidence: aiDecision.confidence,
      category: parsed.category,
    }),
  });

  switch (aiDecision.kind) {
    case "approved":
      return {
        kind: "approved",
        normalizedText: preFilterOutcome.normalizedText,
        reasonCode: aiDecision.reasonCode,
        ruleOrModelVersion: aiDecision.ruleOrModelVersion,
      };

    case "soft_rejected":
      return {
        kind: "soft_rejected",
        reasonCode: aiDecision.reasonCode,
        guidance: aiDecision.guidance,
        ruleOrModelVersion: aiDecision.ruleOrModelVersion,
      };

    case "crisis_intercept":
      return {
        kind: "crisis_intercept",
        reasonCode: aiDecision.reasonCode,
        ruleOrModelVersion: aiDecision.ruleOrModelVersion,
      };

    case "flagged_review": {
      const queueId = generateValidatedId(deps.generateId);
      await insertModerationQueueItem(db, {
        id: queueId,
        duaId: null,
        auditEventId: eventId,
        shard: parsed.shard,
        triggerSource: "ai_flagged",
        reasonCode: aiDecision.reasonCode,
        ruleOrModelVersion: aiDecision.ruleOrModelVersion,
        aiConfidence: aiDecision.confidence,
        previewText: preFilterOutcome.normalizedText,
        textSha256,
        category: parsed.category,
        createdAt: submittedAt,
      });

      return {
        kind: "flagged_review",
        normalizedText: preFilterOutcome.normalizedText,
        reasonCode: aiDecision.reasonCode,
        ruleOrModelVersion: aiDecision.ruleOrModelVersion,
        auditEventId: eventId,
      };
    }

    default:
      return assertNever(aiDecision);
  }
}
