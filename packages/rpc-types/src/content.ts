import { z } from "zod";
import { isoDatetimeSchema } from "./common.js";

export const getQiyamPassagesInputSchema = z.object({
  tab: z.enum(["quran", "prophetic_duas"]).optional(),
  limit: z.number().int().min(1).max(30).optional(),
});
export type GetQiyamPassagesInput = z.infer<typeof getQiyamPassagesInputSchema>;

export const qiyamPassageSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["quran", "prophetic_dua"]),
  sourceLabel: z.string().min(1),
  arabicText: z.string().min(1),
  translation: z.string().min(1),
  transliteration: z.string().optional(),
  audioUrl: z.string().url().nullable().optional(),
  attribution: z.string().min(1),
});
export type QiyamPassage = z.infer<typeof qiyamPassageSchema>;

export const qiyamPassagesPayloadSchema = z.object({
  passages: z.array(qiyamPassageSchema),
  source: z.enum(["live", "r2_cache", "bundled_fallback"]),
  fetchedAt: isoDatetimeSchema,
});
export type QiyamPassagesPayload = z.infer<typeof qiyamPassagesPayloadSchema>;

export const optionalCharityCardSchema = z.object({
  title: z.string().min(1),
  subtitle: z.string().min(1),
  campaignName: z.string().min(1),
  url: z.string().url(),
  source: z.enum(["launchgood", "fallback"]),
});
export type OptionalCharityCard = z.infer<typeof optionalCharityCardSchema>;

export interface ContentServiceRpc {
  getQiyamPassages(input?: GetQiyamPassagesInput): Promise<QiyamPassagesPayload>;
  getOptionalCharityCard(): Promise<OptionalCharityCard | null>;
}
