import {
  DUA_CATEGORIES,
  type DuaCategory,
  type SubmitDuaRequest,
  type SubmitDuaResponse,
  submitDuaResponseSchema,
} from "@final-third/rpc-types";
import type { CuratedCity } from "@final-third/solar-math";
import { makePreviewSnippet, type StoredReceipt } from "../storage/receipts.js";

export const DUA_MAX_CHARS = 180;
export const DUA_MIN_CHARS = 10;

export const CATEGORY_LABELS: Readonly<Record<DuaCategory, string>> = {
  healing: "Healing",
  family: "Family",
  guidance: "Guidance",
  grief: "Grief",
  gratitude: "Gratitude",
  ummah: "Ummah",
  quiet_struggle: "Struggle",
};

export const COMPOSER_CATEGORIES: readonly DuaCategory[] = DUA_CATEGORIES;

export const PRIVACY_PLEDGE = "Anonymous. Others will read it and say Ameen.";
export const UNKNOWN_ORIGIN_LABEL = "Somewhere on Earth";

/** Fixed wording per rejection reason, so AI-written hints never reach the screen. */
const REJECTION_COPY: Readonly<Record<string, string>> = {
  TOO_SHORT: "Write a few more words.",
  TOO_LONG: "Keep it under 180 characters.",
  CONTAINS_LINK_OR_HANDLE: "Remove links and usernames.",
  CONTAINS_PII: "Remove phone numbers, emails or bank details.",
  COMMERCIAL_OR_SPAM: "This looks like an advert or spam. Please change the wording.",
  PROFANITY_OR_ABUSE: "Remove swearing or insults.",
  REGION_PAUSED: "Duas are paused right now. Try again later.",
  REGION_SLOW_MODE: "Wait a moment, then send again.",
};

export function rejectionMessage(reasonCode: string): string {
  const reason = REJECTION_COPY[reasonCode] ?? "This can't be posted. Please change the wording.";
  return `${reason} Your dua is still here.`;
}

export type OriginChoice = "city" | "earth";

/** Everything the composer UI can render after a submit attempt. */
export type ComposerOutcome =
  | { readonly kind: "approved"; readonly receipt: StoredReceipt; readonly shard: string }
  | { readonly kind: "flagged_review"; readonly receipt: StoredReceipt; readonly message: string }
  | { readonly kind: "soft_rejected"; readonly guidance: string; readonly reasonCode: string }
  | { readonly kind: "crisis_intercept" }
  | { readonly kind: "error"; readonly message: string };

export function counterLabel(length: number): string {
  return `${length} / ${DUA_MAX_CHARS}`;
}

export function canSubmit(text: string, category: DuaCategory | null, busy: boolean): boolean {
  const trimmed = text.trim();
  return (
    !busy && category !== null && trimmed.length >= DUA_MIN_CHARS && trimmed.length <= DUA_MAX_CHARS
  );
}

export function buildSubmitRequest(
  text: string,
  category: DuaCategory,
  origin: OriginChoice,
  city: CuratedCity,
): SubmitDuaRequest {
  const base = { text: text.trim(), category };
  if (origin === "earth") return { ...base, cityLabel: UNKNOWN_ORIGIN_LABEL };
  return { ...base, cityId: city.id, cityLabel: city.name, lat: city.lat, lon: city.lon };
}

const GENERIC_ERROR = "Couldn't send. Your dua is still here. Try again.";

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/**
 * Posts a dua through public-gateway and maps the response to a ComposerOutcome.
 * Never logs the request/response bodies (dua text must not leak to logs).
 */
export async function submitDua(
  fetchFn: FetchLike,
  request: SubmitDuaRequest,
  now: Date,
): Promise<ComposerOutcome> {
  let response: Response;
  try {
    response = await fetchFn("/api/duas", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(request),
      cache: "no-store",
      referrerPolicy: "no-referrer",
    });
  } catch {
    return { kind: "error", message: GENERIC_ERROR };
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    return { kind: "error", message: GENERIC_ERROR };
  }
  const parsed = submitDuaResponseSchema.safeParse(json);
  if (!parsed.success) {
    return {
      kind: "error",
      message: response.status === 429 ? "Wait a moment, then send again." : GENERIC_ERROR,
    };
  }
  return mapResponse(parsed.data, request, now);
}

export function mapResponse(
  data: SubmitDuaResponse,
  request: SubmitDuaRequest,
  now: Date,
): ComposerOutcome {
  switch (data.status) {
    case "approved":
      return {
        kind: "approved",
        shard: data.shard,
        receipt: {
          duaId: data.duaId,
          receiptToken: data.receiptToken,
          category: request.category,
          previewSnippet: makePreviewSnippet(request.text),
          createdAt: now.toISOString(),
          expiresAt: data.expiresAt,
        },
      };
    case "flagged_review":
      return {
        kind: "flagged_review",
        message: data.message,
        receipt: {
          duaId: data.duaId,
          receiptToken: data.receiptToken,
          category: request.category,
          previewSnippet: makePreviewSnippet(request.text),
          createdAt: now.toISOString(),
          expiresAt: new Date(now.getTime() + 48 * 60 * 60 * 1000).toISOString(),
        },
      };
    case "soft_rejected":
      return { kind: "soft_rejected", guidance: data.guidance, reasonCode: data.reasonCode };
    case "crisis_intercept":
      return { kind: "crisis_intercept" };
    default: {
      const unreachable: never = data;
      throw new Error(`Unhandled response: ${String(unreachable)}`);
    }
  }
}
