import {
  deleteByReceiptOutputSchema,
  getMyDuasOutputSchema,
  type MyDuaReceiptSummary,
} from "@final-third/rpc-types";
import { parseImportFragment, type StoredReceipt } from "../storage/receipts.js";

export interface ReceiptViewModel {
  readonly receipt: StoredReceipt;
  readonly live: MyDuaReceiptSummary | null;
}

export type LookupOutcome =
  | { readonly kind: "ok"; readonly items: readonly MyDuaReceiptSummary[] }
  | { readonly kind: "error"; readonly message: string };

export type DeleteOutcome =
  | { readonly kind: "ok"; readonly deleted: boolean }
  | { readonly kind: "error"; readonly message: string };

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** Computes remaining time until 48h auto-expiry using an injected clock. */
export function formatRemainingTime(
  expiresAtIso: string,
  now: Date,
): { readonly label: string; readonly expired: boolean } {
  const expiresMs = Date.parse(expiresAtIso);
  if (Number.isNaN(expiresMs)) return { label: "Up to 48h left", expired: false };
  const diffMs = expiresMs - now.getTime();
  if (diffMs <= 0) return { label: "Expired", expired: true };
  const totalMinutes = Math.ceil(diffMs / 60_000);
  if (totalMinutes < 60) {
    return { label: `${totalMinutes}m left`, expired: false };
  }
  const hours = Math.floor(totalMinutes / 60);
  return { label: `${hours}h left`, expired: false };
}

/**
 * Accepts a full `#import=` URL, a bare `#import=...` fragment, or `import=...`
 * and returns a validated `StoredReceipt` (never reads query params).
 */
export function parseImportInput(raw: string): StoredReceipt | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return null;
  const hashIndex = trimmed.indexOf("#");
  if (hashIndex >= 0) {
    return parseImportFragment(trimmed.slice(hashIndex));
  }
  if (trimmed.startsWith("import=")) {
    return parseImportFragment(`#${trimmed}`);
  }
  return parseImportFragment(`#import=${trimmed}`);
}

/** Looks up live Ameen counts & cities reached using SHA-256 hashes only. */
export async function lookupMyDuas(
  fetchFn: FetchLike,
  receipts: readonly StoredReceipt[],
  hashFn: (token: string) => Promise<string>,
): Promise<LookupOutcome> {
  if (receipts.length === 0) return { kind: "ok", items: [] };
  const receiptHashes = await Promise.all(receipts.slice(0, 50).map((r) => hashFn(r.receiptToken)));

  let response: Response;
  try {
    response = await fetchFn("/api/my-duas/lookup", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ receiptHashes }),
      cache: "no-store",
      referrerPolicy: "no-referrer",
    });
  } catch {
    return {
      kind: "error",
      message: "Couldn't update Ameen counts. Check your connection.",
    };
  }

  if (!response.ok) {
    return {
      kind: "error",
      message: "Couldn't update Ameen counts.",
    };
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    return { kind: "error", message: "Couldn't update Ameen counts." };
  }

  const parsed = getMyDuasOutputSchema.safeParse(json);
  if (!parsed.success) {
    return { kind: "error", message: "Couldn't update Ameen counts." };
  }
  return { kind: "ok", items: parsed.data.items };
}

/** Permanently deletes a dua from its D1 shard using the SHA-256 receipt hash. */
export async function deleteMyDua(
  fetchFn: FetchLike,
  duaId: string,
  receiptHash: string,
): Promise<DeleteOutcome> {
  let response: Response;
  try {
    response = await fetchFn(`/api/duas/${encodeURIComponent(duaId)}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ receiptHash }),
      cache: "no-store",
      referrerPolicy: "no-referrer",
    });
  } catch {
    return {
      kind: "error",
      message: "Couldn't delete. Check your connection.",
    };
  }

  if (!response.ok && response.status !== 404) {
    return {
      kind: "error",
      message: "Couldn't delete. Try again.",
    };
  }

  if (response.status === 404) {
    return { kind: "ok", deleted: true };
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    return { kind: "ok", deleted: true };
  }
  const parsed = deleteByReceiptOutputSchema.safeParse(json);
  return { kind: "ok", deleted: parsed.success ? parsed.data.deleted : true };
}
