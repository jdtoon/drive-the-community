import { z } from "zod";
import {
  cityIdSchema,
  cityLabelSchema,
  duaCategorySchema,
  duaIdSchema,
  flagReasonSchema,
  isoDatetimeSchema,
  latSchema,
  lonSchema,
  moderationResolutionSchema,
  regionShardSchema,
  sha256HexSchema,
  slowModeSecondsSchema,
} from "./common.js";
import { optionalCharityCardSchema, qiyamPassagesPayloadSchema } from "./content.js";

export const submitDuaRequestSchema = z.object({
  category: duaCategorySchema,
  text: z
    .string()
    .trim()
    .min(1, "Please enter a dua")
    .max(500, "Submission exceeds maximum allowed length"),
  cityId: cityIdSchema.optional(),
  cityLabel: cityLabelSchema.default("Somewhere on Earth"),
  lat: latSchema.optional(),
  lon: lonSchema.optional(),
});
export type SubmitDuaRequest = z.input<typeof submitDuaRequestSchema>;
export type ParsedSubmitDuaRequest = z.output<typeof submitDuaRequestSchema>;

export const submitDuaResponseSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("approved"),
    duaId: duaIdSchema,
    shard: regionShardSchema,
    receiptToken: z.string().min(16).max(128),
    expiresAt: isoDatetimeSchema,
  }),
  z.object({
    status: z.literal("flagged_review"),
    duaId: duaIdSchema,
    shard: regionShardSchema,
    receiptToken: z.string().min(16).max(128),
    message: z.string().min(1),
  }),
  z.object({
    status: z.literal("soft_rejected"),
    reasonCode: z.string().min(1),
    guidance: z.string().min(1),
  }),
  z.object({
    status: z.literal("crisis_intercept"),
    reasonCode: z.string().min(1),
  }),
]);
export type SubmitDuaResponse = z.infer<typeof submitDuaResponseSchema>;

export const ameenRequestSchema = z.object({
  watcherCityLabel: cityLabelSchema.optional(),
  watcherLat: latSchema.optional(),
  watcherLon: lonSchema.optional(),
});
export type AmeenRequest = z.infer<typeof ameenRequestSchema>;

export const flagRequestSchema = z.object({
  reason: flagReasonSchema,
});
export type FlagRequest = z.infer<typeof flagRequestSchema>;

export const lookupReceiptsSchema = z.object({
  receiptHashes: z.array(sha256HexSchema).min(1).max(50),
});
export type LookupReceiptsRequest = z.infer<typeof lookupReceiptsSchema>;

export const deleteDuaRequestSchema = z.object({
  receiptHash: sha256HexSchema,
});
export type DeleteDuaRequest = z.infer<typeof deleteDuaRequestSchema>;

export const modDecisionSchema = z.object({
  duaId: duaIdSchema,
  shard: regionShardSchema,
  resolution: moderationResolutionSchema,
  reasonNote: z.string().trim().min(5, "Reason note must be at least 5 characters").max(500),
});
export type ModDecisionRequest = z.infer<typeof modDecisionSchema>;

export const regionControlSchema = z.object({
  slowMode: z.boolean(),
  slowModeSeconds: slowModeSecondsSchema.optional(),
  paused: z.boolean(),
  reasonNote: z.string().trim().min(5, "Reason note must be at least 5 characters").max(500),
});
export type RegionControlRequest = z.infer<typeof regionControlSchema>;

export const qiyamContentResponseSchema = z.object({
  passages: qiyamPassagesPayloadSchema,
  charityCard: optionalCharityCardSchema.nullable(),
});
export type QiyamContentResponse = z.infer<typeof qiyamContentResponseSchema>;

export const healthResponseSchema = z.object({
  status: z.literal("ok"),
  service: z.string().min(1),
  version: z.string().min(1),
  env: z.string().min(1),
});
export type HealthResponse = z.infer<typeof healthResponseSchema>;

export const opsRoleSchema = z.enum(["moderator", "auditor"]);
export type OpsRole = z.infer<typeof opsRoleSchema>;

export const opsSessionResponseSchema = z.object({
  authenticated: z.literal(true),
  role: opsRoleSchema,
  subjectLabel: z.string().min(1),
});
export type OpsSessionResponse = z.infer<typeof opsSessionResponseSchema>;
