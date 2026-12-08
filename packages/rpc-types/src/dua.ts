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
} from "./common.js";

export const submitApprovedDuaInputSchema = z.object({
  duaId: duaIdSchema,
  shard: regionShardSchema,
  category: duaCategorySchema,
  text: z.string().trim().min(10).max(180),
  cityLabel: cityLabelSchema,
  cityId: cityIdSchema.optional(),
  lat: latSchema.optional(),
  lon: lonSchema.optional(),
  receiptHash: sha256HexSchema,
  createdAt: isoDatetimeSchema,
  expiresAt: isoDatetimeSchema,
});
export type SubmitApprovedDuaInput = z.infer<typeof submitApprovedDuaInputSchema>;

export const submitHeldDuaInputSchema = submitApprovedDuaInputSchema.extend({
  auditEventId: z.string().trim().min(1).max(128),
  reasonCode: z.string().trim().min(1).max(64),
});
export type SubmitHeldDuaInput = z.infer<typeof submitHeldDuaInputSchema>;

export const submitDuaRecordOutputSchema = z.object({
  duaId: duaIdSchema,
  shard: regionShardSchema,
  status: z.enum(["approved", "flagged_review"]),
  createdAt: isoDatetimeSchema,
  expiresAt: isoDatetimeSchema,
});
export type SubmitDuaRecordOutput = z.infer<typeof submitDuaRecordOutputSchema>;

export const listNightWatchFeedInputSchema = z.object({
  shard: regionShardSchema,
  cursor: z.string().trim().min(1).max(128).optional(),
  limit: z.number().int().min(1).max(50).optional(),
  category: duaCategorySchema.optional(),
  excludeIds: z.array(duaIdSchema).max(50).optional(),
});
export type ListNightWatchFeedInput = z.infer<typeof listNightWatchFeedInputSchema>;

export const nightWatchCardSchema = z.object({
  duaId: duaIdSchema,
  shard: regionShardSchema,
  category: duaCategorySchema,
  text: z.string().min(1).max(180),
  cityLabel: cityLabelSchema,
  createdAt: isoDatetimeSchema,
  expiresAt: isoDatetimeSchema,
  ameenCount: z.number().int().min(0),
});
export type NightWatchCard = z.infer<typeof nightWatchCardSchema>;

export const listNightWatchFeedOutputSchema = z.object({
  items: z.array(nightWatchCardSchema),
  nextCursor: z.string().nullable(),
  shard: regionShardSchema,
});
export type ListNightWatchFeedOutput = z.infer<typeof listNightWatchFeedOutputSchema>;

export const recordAmeenInputSchema = z.object({
  duaId: duaIdSchema,
  shard: regionShardSchema,
  deviceSessionHash: sha256HexSchema,
  watcherCityLabel: cityLabelSchema.optional(),
  watcherLat: latSchema.optional(),
  watcherLon: lonSchema.optional(),
  createdAt: isoDatetimeSchema,
});
export type RecordAmeenInput = z.infer<typeof recordAmeenInputSchema>;

export const recordAmeenOutputSchema = z.object({
  duaId: duaIdSchema,
  shard: regionShardSchema,
  ameenCount: z.number().int().min(0),
  alreadyRecorded: z.boolean(),
  duaCityLabel: cityLabelSchema,
  duaLat: latSchema.optional(),
  duaLon: lonSchema.optional(),
});
export type RecordAmeenOutput = z.infer<typeof recordAmeenOutputSchema>;

export const getMyDuasInputSchema = z.object({
  shard: regionShardSchema.optional(),
  receiptHashes: z.array(sha256HexSchema).min(1).max(50),
});
export type GetMyDuasInput = z.infer<typeof getMyDuasInputSchema>;

export const myDuaReceiptSummarySchema = z.object({
  duaId: duaIdSchema,
  shard: regionShardSchema,
  category: duaCategorySchema,
  text: z.string().min(1).max(180),
  cityLabel: cityLabelSchema,
  status: z.enum(["approved", "flagged_review", "removed", "expired"]),
  ameenCount: z.number().int().min(0),
  citiesReached: z.number().int().min(0),
  createdAt: isoDatetimeSchema,
  expiresAt: isoDatetimeSchema,
});
export type MyDuaReceiptSummary = z.infer<typeof myDuaReceiptSummarySchema>;

export const getMyDuasOutputSchema = z.object({
  items: z.array(myDuaReceiptSummarySchema),
});
export type GetMyDuasOutput = z.infer<typeof getMyDuasOutputSchema>;

export const deleteByReceiptInputSchema = z.object({
  duaId: duaIdSchema,
  shard: regionShardSchema,
  receiptHash: sha256HexSchema,
});
export type DeleteByReceiptInput = z.infer<typeof deleteByReceiptInputSchema>;

export const deleteByReceiptOutputSchema = z.object({
  deleted: z.boolean(),
  duaId: duaIdSchema,
  shard: regionShardSchema,
});
export type DeleteByReceiptOutput = z.infer<typeof deleteByReceiptOutputSchema>;

export const flagDuaInputSchema = z.object({
  duaId: duaIdSchema,
  shard: regionShardSchema,
  reason: flagReasonSchema,
  reporterSessionHash: sha256HexSchema,
  createdAt: isoDatetimeSchema,
});
export type FlagDuaInput = z.infer<typeof flagDuaInputSchema>;

export const flagDuaOutputSchema = z.object({
  flagged: z.boolean(),
  duaId: duaIdSchema,
  shard: regionShardSchema,
  flagCount: z.number().int().min(0),
  autoHeld: z.boolean(),
});
export type FlagDuaOutput = z.infer<typeof flagDuaOutputSchema>;

export const resolveModerationItemInputSchema = z.object({
  duaId: duaIdSchema,
  shard: regionShardSchema,
  resolution: moderationResolutionSchema,
  moderatorId: z.string().trim().min(1).max(128),
  reasonNote: z.string().trim().min(5).max(500),
  resolvedAt: isoDatetimeSchema,
});
export type ResolveModerationItemInput = z.infer<typeof resolveModerationItemInputSchema>;

export const resolveModerationItemOutputSchema = z.object({
  duaId: duaIdSchema,
  shard: regionShardSchema,
  resolution: moderationResolutionSchema,
  resolved: z.boolean(),
});
export type ResolveModerationItemOutput = z.infer<typeof resolveModerationItemOutputSchema>;

export interface DuaServiceRpc {
  submitApprovedDua(input: SubmitApprovedDuaInput): Promise<SubmitDuaRecordOutput>;
  submitHeldDua(input: SubmitHeldDuaInput): Promise<SubmitDuaRecordOutput>;
  listNightWatchFeed(input: ListNightWatchFeedInput): Promise<ListNightWatchFeedOutput>;
  recordAmeen(input: RecordAmeenInput): Promise<RecordAmeenOutput>;
  getMyDuasByReceiptHashes(input: GetMyDuasInput): Promise<GetMyDuasOutput>;
  deleteByReceiptHash(input: DeleteByReceiptInput): Promise<DeleteByReceiptOutput>;
  flagDua(input: FlagDuaInput): Promise<FlagDuaOutput>;
  resolveModerationItem(input: ResolveModerationItemInput): Promise<ResolveModerationItemOutput>;
}
