import { describe, expect, it } from "vitest";
import {
  deleteMyDua,
  formatRemainingTime,
  lookupMyDuas,
  parseImportInput,
} from "../src/lib/state/my-duas.js";
import { fetchWatchDeck, formatRelativeAge, sendAmeen, sendFlag } from "../src/lib/state/watch.js";
import {
  buildReceiptLink,
  getOrCreateWatcherSessionId,
  loadReceipts,
  maskReceiptToken,
  type ReceiptStorage,
  removeReceipt,
  type StoredReceipt,
  saveReceipt,
  sha256Hex,
} from "../src/lib/storage/receipts.js";

function createMemoryStorage(): ReceiptStorage {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

const sampleReceipt: StoredReceipt = {
  duaId: "emea_01JABC1234567890",
  receiptToken: "thl_emea_secretTokenValue123456",
  category: "healing",
  previewSnippet: "May my mother recover with ease.",
  createdAt: "2026-12-09T01:00:00.000Z",
  expiresAt: "2026-12-11T01:00:00.000Z",
};

describe("receipts vault P4 extensions", () => {
  it("removes a receipt by duaId", () => {
    const storage = createMemoryStorage();
    const now = new Date("2026-12-09T02:00:00.000Z");
    saveReceipt(storage, sampleReceipt, now);
    expect(loadReceipts(storage)).toHaveLength(1);
    expect(removeReceipt(storage, sampleReceipt.duaId)).toBe(true);
    expect(loadReceipts(storage)).toHaveLength(0);
  });

  it("persists a stable watcher session ID", () => {
    const storage = createMemoryStorage();
    const first = getOrCreateWatcherSessionId(
      storage,
      () => "11111111-2222-4333-8444-555555555555",
    );
    const second = getOrCreateWatcherSessionId(
      storage,
      () => "99999999-2222-4333-8444-555555555555",
    );
    expect(first).toBe("11111111-2222-4333-8444-555555555555");
    expect(second).toBe(first);
  });

  it("masks receipt tokens without revealing the secret body", () => {
    expect(maskReceiptToken(sampleReceipt.receiptToken)).toBe("thl_emea_••••3456");
  });

  it("computes lowercase 64-char SHA-256 hex", async () => {
    const digest = await sha256Hex("hello");
    expect(digest).toBe("2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824");
  });
});

describe("Screen 04 watch state", () => {
  it("formats relative ages cleanly with injected clock", () => {
    const now = new Date("2026-12-09T03:30:00.000Z");
    expect(formatRelativeAge("2026-12-09T03:29:40.000Z", now)).toBe("Just now");
    expect(formatRelativeAge("2026-12-09T03:12:00.000Z", now)).toBe("18m ago");
    expect(formatRelativeAge("2026-12-09T01:00:00.000Z", now)).toBe("2h ago");
  });

  it("fetches Night Watch deck cards", async () => {
    const fakeFetch = async () =>
      new Response(
        JSON.stringify({
          shard: "emea",
          nextCursor: null,
          items: [
            {
              duaId: "emea_01JABC1234567890",
              shard: "emea",
              category: "healing",
              text: "May my mother recover with ease and peace.",
              cityLabel: "Johannesburg",
              createdAt: "2026-12-09T01:00:00.000Z",
              expiresAt: "2026-12-11T01:00:00.000Z",
              ameenCount: 3,
            },
          ],
        }),
        { status: 200 },
      );

    const outcome = await fetchWatchDeck(fakeFetch, "emea");
    expect(outcome.kind).toBe("ok");
    if (outcome.kind === "ok") {
      expect(outcome.items).toHaveLength(1);
      expect(outcome.items[0]?.ameenCount).toBe(3);
    }
  });

  it("sends X-Device-Session header for idempotent Ameen", async () => {
    let seenHeader: string | null = null;
    const fakeFetch = async (_url: string, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      seenHeader = headers.get("x-device-session");
      return new Response(
        JSON.stringify({
          duaId: "emea_01JABC1234567890",
          shard: "emea",
          ameenCount: 4,
          alreadyRecorded: false,
          duaCityLabel: "Johannesburg",
        }),
        { status: 200 },
      );
    };

    const outcome = await sendAmeen(fakeFetch, "emea_01JABC1234567890", "session-uuid-1234");
    expect(seenHeader).toBe("session-uuid-1234");
    expect(outcome).toEqual({ kind: "ok", ameenCount: 4, alreadyRecorded: false });
  });

  it("submits discreet flag report", async () => {
    const fakeFetch = async () =>
      new Response(
        JSON.stringify({
          flagged: true,
          duaId: "emea_01JABC1234567890",
          shard: "emea",
          flagCount: 1,
          autoHeld: true,
        }),
        { status: 200 },
      );

    const outcome = await sendFlag(fakeFetch, "emea_01JABC1234567890", "personal_info");
    expect(outcome).toEqual({ kind: "ok", autoHeld: true });
  });
});

describe("Screen 05 my-duas state", () => {
  it("formats remaining hours and expired state", () => {
    const now = new Date("2026-12-09T03:00:00.000Z");
    expect(formatRemainingTime("2026-12-11T03:00:00.000Z", now)).toEqual({
      label: "48h left",
      expired: false,
    });
    expect(formatRemainingTime("2026-12-09T02:00:00.000Z", now)).toEqual({
      label: "Expired",
      expired: true,
    });
  });

  it("parses #import= fragment links and rejects invalid strings", () => {
    const link = buildReceiptLink("https://final-third.example", sampleReceipt);
    expect(parseImportInput(link)).toEqual(sampleReceipt);
    expect(parseImportInput("not-a-valid-link")).toBeNull();
  });

  it("sends only SHA-256 hashes on lookup and delete", async () => {
    const seenBodies: string[] = [];
    const fakeFetch = async (url: string, init?: RequestInit) => {
      seenBodies.push(String(init?.body ?? ""));
      if (url === "/api/my-duas/lookup") {
        return new Response(JSON.stringify({ items: [] }), { status: 200 });
      }
      return new Response(
        JSON.stringify({ deleted: true, duaId: sampleReceipt.duaId, shard: "emea" }),
        { status: 200 },
      );
    };

    await lookupMyDuas(fakeFetch, [sampleReceipt], sha256Hex);
    const hash = await sha256Hex(sampleReceipt.receiptToken);
    await deleteMyDua(fakeFetch, sampleReceipt.duaId, hash);

    expect(seenBodies[0]).toContain(hash);
    expect(seenBodies[0]).not.toContain(sampleReceipt.receiptToken);
    expect(seenBodies[1]).toContain(hash);
    expect(seenBodies[1]).not.toContain(sampleReceipt.receiptToken);
  });
});
