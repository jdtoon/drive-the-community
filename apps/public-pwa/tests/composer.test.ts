import { describe, expect, it } from "vitest";
import {
  buildSubmitRequest,
  canSubmit,
  counterLabel,
  mapResponse,
  rejectionMessage,
  submitDua,
} from "../src/lib/state/composer.js";
import {
  buildReceiptLink,
  loadReceipts,
  parseImportFragment,
  RECEIPT_STORAGE_KEY,
  type ReceiptStorage,
  type StoredReceipt,
  saveReceipt,
} from "../src/lib/storage/receipts.js";

const NOW = new Date("2026-12-08T22:00:00.000Z");
const receipt: StoredReceipt = {
  duaId: "emea_abc12345",
  receiptToken: "thl_emea_0123456789abcdef0123456789abcdef",
  category: "healing",
  previewSnippet: "Ease the heart…",
  createdAt: NOW.toISOString(),
  expiresAt: "2026-12-10T22:00:00.000Z",
};

function memoryStorage(): ReceiptStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
  };
}

const request = { text: "May Allah ease every heart tonight", category: "healing" } as const;
const json = (body: unknown, status: number) => async () =>
  new Response(JSON.stringify(body), { status });

describe("receipt vault", () => {
  it("round-trips through storage and prunes expired receipts", () => {
    const s = memoryStorage();
    expect(saveReceipt(s, receipt, NOW)).toBe(true);
    expect(loadReceipts(s)).toEqual([receipt]);
    const later = new Date("2026-12-11T00:00:00.000Z");
    saveReceipt(s, { ...receipt, duaId: "emea_other999" }, later);
    expect(loadReceipts(s).map((r) => r.duaId)).toEqual(["emea_other999"]);
  });

  it("puts the token only in the URL fragment, never the query", () => {
    const link = buildReceiptLink("https://x.example", receipt);
    const url = new URL(link);
    expect(url.search).toBe("");
    expect(url.pathname).toBe("/my-duas");
    expect(url.hash.startsWith("#import=")).toBe(true);
    expect(parseImportFragment(url.hash)).toEqual(receipt);
  });

  it("rejects malformed fragments and storage", () => {
    expect(parseImportFragment("#import=%%%")).toBeNull();
    expect(parseImportFragment("#other=1")).toBeNull();
    const s = memoryStorage();
    s.setItem(RECEIPT_STORAGE_KEY, "not json");
    expect(loadReceipts(s)).toEqual([]);
  });
});

describe("composer outcomes", () => {
  it("enforces length and category before submit", () => {
    expect(canSubmit("short", "healing", false)).toBe(false);
    expect(canSubmit("a sincere long enough dua", null, false)).toBe(false);
    expect(canSubmit("a sincere long enough dua", "healing", false)).toBe(true);
    expect(canSubmit("a sincere long enough dua", "healing", true)).toBe(false);
    expect(counterLabel(7)).toBe("7 / 180");
  });

  it("omits coordinates for 'Somewhere on Earth'", () => {
    const city = { id: "cpt", name: "Cape Town", lat: -33.9, lon: 18.4 } as never;
    const earth = buildSubmitRequest("x", "grief", "earth", city);
    expect(earth).toMatchObject({ cityLabel: "Somewhere on Earth" });
    expect("lat" in earth).toBe(false);
    expect(buildSubmitRequest("x", "grief", "city", city)).toMatchObject({ lat: -33.9, lon: 18.4 });
  });

  it("maps all four guardian states; soft-reject and crisis carry no receipt", async () => {
    const approved = await submitDua(
      json(
        {
          status: "approved",
          duaId: receipt.duaId,
          shard: "emea",
          receiptToken: receipt.receiptToken,
          expiresAt: receipt.expiresAt,
        },
        201,
      ),
      request,
      NOW,
    );
    expect(approved.kind).toBe("approved");

    const held = mapResponse(
      {
        status: "flagged_review",
        duaId: receipt.duaId as never,
        shard: "emea",
        receiptToken: receipt.receiptToken,
        message: "m",
      },
      request,
      NOW,
    );
    expect(held.kind).toBe("flagged_review");

    const soft = await submitDua(
      json(
        {
          status: "soft_rejected",
          reasonCode: "phone",
          guidance: "Please remove phone numbers or links",
        },
        422,
      ),
      { ...request, text: "call 0821234567 now" },
      NOW,
    );
    expect(soft).toEqual({
      kind: "soft_rejected",
      reasonCode: "phone",
      guidance: "Please remove phone numbers or links",
    });
    expect(JSON.stringify(soft)).not.toContain("0821234567");

    const crisis = await submitDua(
      json({ status: "crisis_intercept", reasonCode: "c" }, 200),
      request,
      NOW,
    );
    expect(crisis).toEqual({ kind: "crisis_intercept" });
  });

  it("returns a gentle error on network failure or garbage", async () => {
    const down = await submitDua(
      async () => {
        throw new Error("x");
      },
      request,
      NOW,
    );
    expect(down.kind).toBe("error");
    const bad = await submitDua(json({ nope: 1 }, 500), request, NOW);
    expect(bad.kind).toBe("error");
  });

  it("explains every rejection in fixed words and says the draft is kept", () => {
    expect(rejectionMessage("CONTAINS_PII")).toBe(
      "Remove phone numbers, emails or bank details. Your dua is still here.",
    );
    expect(rejectionMessage("ANY_AI_REASON")).toBe(
      "This can't be posted. Please change the wording. Your dua is still here.",
    );
  });
});
