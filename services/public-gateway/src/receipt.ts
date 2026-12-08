import { prefixForShard, type RegionShard } from "@final-third/shard-router";

const RECEIPT_RANDOM_BYTES = 24;

function bytesToHex(bytes: Uint8Array): string {
  let out = "";
  for (const byte of bytes) {
    out += byte.toString(16).padStart(2, "0");
  }
  return out;
}

export async function sha256Hex(value: string): Promise<string> {
  const encoded = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return bytesToHex(new Uint8Array(digest));
}

export function defaultGenerateId(): string {
  return crypto.randomUUID();
}

export function defaultGenerateReceiptToken(shard: RegionShard): string {
  const randomBytes = new Uint8Array(RECEIPT_RANDOM_BYTES);
  crypto.getRandomValues(randomBytes);
  return `thl_${prefixForShard(shard)}_${bytesToHex(randomBytes)}`;
}
