import { z } from "zod";
import {
  auditDecisionSchema,
  duaCategorySchema,
  duaIdSchema,
  isoDatetimeSchema,
  moderationResolutionSchema,
  regionShardSchema,
  sha256HexSchema,
  slowModeSecondsSchema,
} from "./common.js";

export const evaluateSubmissionInputSchema = z.object({
  text: z.string().trim().min(1).max(500),
  category: duaCategorySchema,
  shard: regionShardSchema,
  submittedAt: isoDatetimeSchema,
});
export type EvaluateSubmissionInput = z.infer<typeof evaluateSubmissionInputSchema>;

export const evaluateSubmissionOutputSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("approved"),
    normalizedText: z.string().min(10).max(180),
    reasonCode: z.string().min(1),
    ruleOrModelVersion: z.string().min(1),
  }),
  z.object({
    kind: z.literal("flagged_review"),
    normalizedText: z.string().min(10).max(180),
    reasonCode: z.string().min(1),
    ruleOrModelVersion: z.string().min(1),
    auditEventId: z.string().min(1),
  }),
  z.object({
    kind: z.literal("soft_rejected"),
    reasonCode: z.string().min(1),
    guidance: z.string().min(1),
    ruleOrModelVersion: z.string().min(1),
  }),
  z.object({
    kind: z.literal("crisis_intercept"),
    reasonCode: z.string().min(1),
    ruleOrModelVersion: z.string().min(1),
  }),
]);
export type EvaluateSubmissionOutput = z.infer<typeof evaluateSubmissionOutputSchema>;

export const listReviewQueueInputSchema = z.object({
  shard: regionShardSchema.optional(),
  status: z.enum(["pending", "resolved"]).optional(),
  limit: z.number().int().min(1).max(100).optional(),
  cursor: z.string().trim().min(1).max(128).optional(),
});
export type ListReviewQueueInput = z.infer<typeof listReviewQueueInputSchema>;

export const reviewQueueItemSchema = z.object({
  id: z.string().min(1),
  duaId: duaIdSchema,
  shard: regionShardSchema,
  category: duaCategorySchema,
  text: z.string().min(1).max(180),
  triggerSource: z.enum(["ai_flagged", "user_report"]),
  reasonCode: z.string().min(1),
  ruleOrModelVersion: z.string().min(1),
  textSha256: sha256HexSchema,
  status: z.enum(["pending", "resolved"]),
  createdAt: isoDatetimeSchema,
});
export type ReviewQueueItem = z.infer<typeof reviewQueueItemSchema>;

export const listReviewQueueOutputSchema = z.object({
  items: z.array(reviewQueueItemSchema),
  nextCursor: z.string().nullable(),
});
export type ListReviewQueueOutput = z.infer<typeof listReviewQueueOutputSchema>;

export const recordModDecisionInputSchema = z.object({
  queueItemId: z.string().trim().min(1).max(128),
  duaId: duaIdSchema,
  shard: regionShardSchema,
  resolution: moderationResolutionSchema,
  moderatorId: z.string().trim().min(1).max(128),
  reasonNote: z.string().trim().min(5).max(500),
  decidedAt: isoDatetimeSchema,
});
export type RecordModDecisionInput = z.infer<typeof recordModDecisionInputSchema>;

export const recordModDecisionOutputSchema = z.object({
  auditEventId: z.string().min(1),
  queueItemId: z.string().min(1),
  duaId: duaIdSchema,
  shard: regionShardSchema,
  resolution: moderationResolutionSchema,
  recordedAt: isoDatetimeSchema,
});
export type RecordModDecisionOutput = z.infer<typeof recordModDecisionOutputSchema>;

export const listAuditEventsInputSchema = z.object({
  shard: regionShardSchema.optional(),
  decision: auditDecisionSchema.optional(),
  limit: z.number().int().min(1).max(100).optional(),
  cursor: z.string().trim().min(1).max(128).optional(),
});
export type ListAuditEventsInput = z.infer<typeof listAuditEventsInputSchema>;

export const auditEventSchema = z.object({
  eventId: z.string().min(1),
  timestamp: isoDatetimeSchema,
  actorType: z.enum(["system_rule", "workers_ai", "moderator"]),
  decision: auditDecisionSchema,
  reasonCode: z.string().min(1),
  ruleOrModelVersion: z.string().min(1),
  shard: regionShardSchema,
  textSha256: sha256HexSchema,
});
export type AuditEvent = z.infer<typeof auditEventSchema>;

export const listAuditEventsOutputSchema = z.object({
  items: z.array(auditEventSchema),
  nextCursor: z.string().nullable(),
});
export type ListAuditEventsOutput = z.infer<typeof listAuditEventsOutputSchema>;

export const regionControlStateSchema = z.object({
  shard: regionShardSchema,
  slowMode: z.boolean(),
  slowModeSeconds: slowModeSecondsSchema,
  paused: z.boolean(),
  reasonNote: z.string().max(500),
  updatedBy: z.string().min(1),
  updatedAt: isoDatetimeSchema,
});
export type RegionControlState = z.infer<typeof regionControlStateSchema>;

export const regionControlsSnapshotSchema = z.object({
  controls: z.object({
    emea: regionControlStateSchema,
    apac: regionControlStateSchema,
    americas: regionControlStateSchema,
  }),
});
export type RegionControlsSnapshot = z.infer<typeof regionControlsSnapshotSchema>;

export const setRegionControlInputSchema = z.object({
  shard: regionShardSchema,
  slowMode: z.boolean(),
  slowModeSeconds: slowModeSecondsSchema.optional(),
  paused: z.boolean(),
  reasonNote: z.string().trim().min(5).max(500),
  moderatorId: z.string().trim().min(1).max(128),
  updatedAt: isoDatetimeSchema,
});
export type SetRegionControlInput = z.infer<typeof setRegionControlInputSchema>;

export const getTelemetrySummaryInputSchema = z.object({
  shard: regionShardSchema.optional(),
});
export type GetTelemetrySummaryInput = z.infer<typeof getTelemetrySummaryInputSchema>;

export const telemetryCountsSchema = z.object({
  approved: z.number().int().min(0),
  softRejected: z.number().int().min(0),
  flaggedReview: z.number().int().min(0),
  crisisIntercept: z.number().int().min(0),
  modApprove: z.number().int().min(0),
  modRemove: z.number().int().min(0),
  modCrisisHold: z.number().int().min(0),
  windowStartIso: isoDatetimeSchema,
  windowEndIso: isoDatetimeSchema,
});
export type TelemetrySummary = z.infer<typeof telemetryCountsSchema>;

export interface GuardianServiceRpc {
  evaluateSubmission(input: EvaluateSubmissionInput): Promise<EvaluateSubmissionOutput>;
  listReviewQueue(input: ListReviewQueueInput): Promise<ListReviewQueueOutput>;
  recordModDecision(input: RecordModDecisionInput): Promise<RecordModDecisionOutput>;
  listAuditEvents(input: ListAuditEventsInput): Promise<ListAuditEventsOutput>;
  getTelemetrySummary(input?: GetTelemetrySummaryInput): Promise<TelemetrySummary>;
  getRegionControls(): Promise<RegionControlsSnapshot>;
  setRegionControl(input: SetRegionControlInput): Promise<RegionControlState>;
}
