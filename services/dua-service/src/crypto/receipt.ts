import { SHA256_HEX_RE } from "@final-third/rpc-types";
import { prefixForShard, type RegionShard } from "@final-third/shard-router";

const RECEIPT_TOKEN_BYTES = 32; // 256 bits of CSPRNG entropy

function bytesToHex(bytes: Uint8Array): string {
  let out = "";
  for (const byte of bytes) {
    out += byte.toString(16).padStart(2, "0");
  }
  return out;
}

export function generateReceiptToken(shard?: RegionShard): string {
  const randomBytes = new Uint8Array(RECEIPT_TOKEN_BYTES);
  crypto.getRandomValues(randomBytes);
  const hex = bytesToHex(randomBytes);
  return shard !== undefined ? `thl_${prefixForShard(shard)}_${hex}` : `thl_${hex}`;
}

export async function sha256Hex(value: string): Promise<string> {
  const encoded = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return bytesToHex(new Uint8Array(digest));
}

type SubtleWithTimingSafeEqual = SubtleCrypto & {
  readonly timingSafeEqual?: (
    a: ArrayBuffer | ArrayBufferView,
    b: ArrayBuffer | ArrayBufferView,
  ) => boolean;
};

export function timingSafeEqualHex(expectedHex: string, actualHex: string): boolean {
  if (!SHA256_HEX_RE.test(expectedHex) || !SHA256_HEX_RE.test(actualHex)) {
    return false;
  }

  const encoder = new TextEncoder();
  const aBytes = encoder.encode(expectedHex);
  const bBytes = encoder.encode(actualHex);

  if (aBytes.byteLength !== bBytes.byteLength) {
    return false;
  }

  const subtle = crypto.subtle as SubtleWithTimingSafeEqual;
  if (typeof subtle.timingSafeEqual === "function") {
    return subtle.timingSafeEqual(aBytes, bBytes);
  }

  let diff = 0;
  for (let i = 0; i < aBytes.length; i += 1) {
    diff |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0);
  }
  return diff === 0;
}
