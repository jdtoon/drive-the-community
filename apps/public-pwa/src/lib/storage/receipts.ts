/**
 * On-device private receipt vault.
 *
 * Receipts live ONLY in this browser's localStorage. The raw receipt token is
 * never sent anywhere except inside the explicit delete/lookup calls (as a
 * SHA-256 hash) and never appears in a URL query string: export/import links
 * use the URL fragment (`#import=...`), which browsers do not send to servers
 * or in the Referer header.
 */

export const RECEIPT_STORAGE_KEY = "final-third.receipts.v1";
export const WATCHER_SESSION_STORAGE_KEY = "final-third.watcher-session.v1";
export const IMPORT_FRAGMENT_KEY = "import";
export const PREVIEW_SNIPPET_MAX = 48;
export const MAX_STORED_RECEIPTS = 50;

export interface StoredReceipt {
  readonly duaId: string;
  readonly receiptToken: string;
  readonly category: string;
  readonly previewSnippet: string;
  readonly createdAt: string;
  readonly expiresAt: string;
}

export interface ReceiptStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isStoredReceipt(value: unknown): value is StoredReceipt {
  if (!isRecord(value)) return false;
  return (
    typeof value.duaId === "string" &&
    typeof value.receiptToken === "string" &&
    typeof value.category === "string" &&
    typeof value.previewSnippet === "string" &&
    typeof value.createdAt === "string" &&
    typeof value.expiresAt === "string"
  );
}

export function makePreviewSnippet(text: string): string {
  const collapsed = text.replace(/\s+/g, " ").trim();
  if (collapsed.length <= PREVIEW_SNIPPET_MAX) return collapsed;
  return `${collapsed.slice(0, PREVIEW_SNIPPET_MAX - 1).trimEnd()}…`;
}

export function loadReceipts(storage: ReceiptStorage): readonly StoredReceipt[] {
  try {
    const raw = storage.getItem(RECEIPT_STORAGE_KEY);
    if (raw === null) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isStoredReceipt);
  } catch {
    return [];
  }
}

export function pruneExpired(
  receipts: readonly StoredReceipt[],
  now: Date,
): readonly StoredReceipt[] {
  const nowMs = now.getTime();
  return receipts.filter((r) => Date.parse(r.expiresAt) > nowMs);
}

/** Saves (or replaces by duaId) a receipt. Returns false if storage is unavailable. */
export function saveReceipt(storage: ReceiptStorage, receipt: StoredReceipt, now: Date): boolean {
  try {
    const current = pruneExpired(loadReceipts(storage), now).filter(
      (r) => r.duaId !== receipt.duaId,
    );
    const next = [receipt, ...current].slice(0, MAX_STORED_RECEIPTS);
    storage.setItem(RECEIPT_STORAGE_KEY, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(input: string): string {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
  const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** Builds `/my-duas#import=<payload>`; the token travels only in the fragment. */
export function buildReceiptLink(origin: string, receipt: StoredReceipt): string {
  const payload = toBase64Url(JSON.stringify(receipt));
  return `${origin}/my-duas#${IMPORT_FRAGMENT_KEY}=${payload}`;
}

/** Parses a URL fragment (with or without leading `#`) back into a receipt. */
export function parseImportFragment(fragment: string): StoredReceipt | null {
  try {
    const params = new URLSearchParams(fragment.startsWith("#") ? fragment.slice(1) : fragment);
    const payload = params.get(IMPORT_FRAGMENT_KEY);
    if (payload === null) return null;
    const parsed: unknown = JSON.parse(fromBase64Url(payload));
    return isStoredReceipt(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Removes a receipt by duaId from local storage. Returns false if storage is unavailable. */
export function removeReceipt(storage: ReceiptStorage, duaId: string): boolean {
  try {
    const next = loadReceipts(storage).filter((r) => r.duaId !== duaId);
    storage.setItem(RECEIPT_STORAGE_KEY, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

/**
 * Returns a stable, anonymous per-device session ID for idempotent Ameen recording.
 * Generated with crypto.randomUUID() and kept strictly on-device.
 */
export function getOrCreateWatcherSessionId(
  storage: ReceiptStorage,
  generateId: () => string = () => crypto.randomUUID(),
): string {
  try {
    const existing = storage.getItem(WATCHER_SESSION_STORAGE_KEY);
    if (existing !== null && existing.trim().length >= 16) {
      return existing.trim();
    }
    const created = generateId();
    storage.setItem(WATCHER_SESSION_STORAGE_KEY, created);
    return created;
  } catch {
    return generateId();
  }
}

/** Computes lowercase 64-char SHA-256 hex digest using Web Crypto. */
export async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Masks a receipt token for calm UI display (never reveals full secret). */
export function maskReceiptToken(token: string): string {
  if (token.length <= 8) return "••••";
  const prefixEnd = token.indexOf("_", token.indexOf("_") + 1);
  const prefix = prefixEnd > 0 && prefixEnd < 16 ? token.slice(0, prefixEnd + 1) : "";
  const tail = token.slice(-4);
  return `${prefix}••••${tail}`;
}

/** The only place in the app allowed to touch localStorage (P3/P4 private receipt vault). */
export function getDeviceStorage(): ReceiptStorage {
  return globalThis.localStorage;
}
