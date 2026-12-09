import { type DuaId, REGION_SHARDS, shardFromDuaId } from "@final-third/shard-router";
import { z } from "zod";

export const DUA_CATEGORIES = [
  "healing",
  "family",
  "guidance",
  "grief",
  "gratitude",
  "ummah",
  "quiet_struggle",
] as const;

export const duaCategorySchema = z.enum(DUA_CATEGORIES);
export type DuaCategory = z.infer<typeof duaCategorySchema>;

export const ADAB_DECISION_KINDS = [
  "approved",
  "soft_rejected",
  "flagged_review",
  "crisis_intercept",
] as const;

export const adabDecisionKindSchema = z.enum(ADAB_DECISION_KINDS);
export type AdabDecisionKind = z.infer<typeof adabDecisionKindSchema>;

export const MODERATION_RESOLUTIONS = ["approve", "remove", "confirm_crisis_hold"] as const;

export const moderationResolutionSchema = z.enum(MODERATION_RESOLUTIONS);
export type ModerationResolution = z.infer<typeof moderationResolutionSchema>;

export const CONTROL_AUDIT_DECISION = "control_change" as const;

export const auditDecisionSchema = z.union([
  adabDecisionKindSchema,
  moderationResolutionSchema,
  z.literal(CONTROL_AUDIT_DECISION),
]);
export type AuditDecision = z.infer<typeof auditDecisionSchema>;

export const SLOW_MODE_SECONDS_OPTIONS = [0, 30, 120] as const;

export const slowModeSecondsSchema = z.union([z.literal(0), z.literal(30), z.literal(120)]);
export type SlowModeSeconds = z.infer<typeof slowModeSecondsSchema>;

export const FLAG_REASONS = ["inappropriate", "personal_info", "spam", "other"] as const;

export const flagReasonSchema = z.enum(FLAG_REASONS);
export type FlagReason = z.infer<typeof flagReasonSchema>;

export const regionShardSchema = z.enum(REGION_SHARDS);
export type { DuaId, RegionShard } from "@final-third/shard-router";
export { REGION_SHARDS } from "@final-third/shard-router";

export const duaIdSchema = z
  .string()
  .min(8)
  .max(80)
  .refine((val) => shardFromDuaId(val).ok, {
    message: "Invalid dua ID format",
  })
  .transform((val) => val as DuaId);

export const SHA256_HEX_RE = /^[0-9a-f]{64}$/;

export const sha256HexSchema = z
  .string()
  .regex(SHA256_HEX_RE, "Expected lowercase 64-character SHA-256 hex digest");

export const isoDatetimeSchema = z.iso.datetime();

export const latSchema = z.number().finite().min(-90).max(90);
export const lonSchema = z.number().finite().min(-180).max(180);

export const cityLabelSchema = z.string().trim().min(1).max(80);
export const cityIdSchema = z.string().trim().min(1).max(64);
