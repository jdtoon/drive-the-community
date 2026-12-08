import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { generateReceiptToken, sha256Hex, timingSafeEqualHex } from "../src/crypto/receipt.js";

describe("dua-service receipt crypto helpers", () => {
  it("generates 256-bit crypto-random tokens with optional shard prefix", () => {
    const plainTokens = new Set<string>();
    for (let i = 0; i < 20; i += 1) {
      const token = generateReceiptToken();
      expect(token).toMatch(/^thl_[0-9a-f]{64}$/);
      plainTokens.add(token);
    }
    expect(plainTokens.size).toBe(20);

    expect(generateReceiptToken("emea")).toMatch(/^thl_emea_[0-9a-f]{64}$/);
    expect(generateReceiptToken("apac")).toMatch(/^thl_apac_[0-9a-f]{64}$/);
    expect(generateReceiptToken("americas")).toMatch(/^thl_amer_[0-9a-f]{64}$/);
  });

  it("computes deterministic 64-char lowercase SHA-256 hex digests", async () => {
    const input = "thl_emea_0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    const expected = createHash("sha256").update(input, "utf8").digest("hex");

    const actual = await sha256Hex(input);
    expect(actual).toBe(expected);
    expect(actual).toMatch(/^[0-9a-f]{64}$/);
  });

  it("compares 64-char SHA-256 hex digests in constant time and rejects invalid/mismatched hashes", () => {
    const hashA = "a".repeat(64);
    const hashB = `${"a".repeat(63)}b`;
    const uppercaseHash = "A".repeat(64);
    const shortHash = "a".repeat(62);
    const longHash = "a".repeat(66);
    const nonHexHash = `${"g".repeat(64)}`;

    expect(timingSafeEqualHex(hashA, hashA)).toBe(true);
    expect(timingSafeEqualHex(hashA, hashB)).toBe(false);
    expect(timingSafeEqualHex(hashA, uppercaseHash)).toBe(false);
    expect(timingSafeEqualHex(hashA, shortHash)).toBe(false);
    expect(timingSafeEqualHex(hashA, longHash)).toBe(false);
    expect(timingSafeEqualHex(hashA, nonHexHash)).toBe(false);
    expect(timingSafeEqualHex(shortHash, shortHash)).toBe(false);
  });

  it("uses fallback constant-time loop cleanly when subtle.timingSafeEqual is unavailable", () => {
    const originalSubtle = crypto.subtle;
    const subtleWithoutTimingSafe = {
      digest: originalSubtle.digest.bind(originalSubtle),
    } as SubtleCrypto;

    const spy = vi.spyOn(crypto, "subtle", "get").mockReturnValue(subtleWithoutTimingSafe);
    try {
      const hashA = "0123456789abcdef".repeat(4);
      const hashB = `${"0123456789abcdef".repeat(3)}0123456789abcde0`;
      expect(timingSafeEqualHex(hashA, hashA)).toBe(true);
      expect(timingSafeEqualHex(hashA, hashB)).toBe(false);
    } finally {
      spy.mockRestore();
    }
  });
});
