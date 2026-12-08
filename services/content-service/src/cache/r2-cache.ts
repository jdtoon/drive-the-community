import { z } from "zod";

export const QIYAM_PASSAGES_CACHE_KEY = "qiyam/passages-v1.json";
export const QIYAM_PASSAGES_TTL_MS = 86_400_000;

export const CHARITY_CAMPAIGNS_CACHE_KEY = "charity/campaigns-v1.json";
export const CHARITY_CAMPAIGNS_TTL_MS = 3_600_000;

export type R2CacheReadResult<T> =
  | { readonly status: "fresh"; readonly data: T; readonly cachedAt: number }
  | { readonly status: "stale"; readonly data: T; readonly cachedAt: number }
  | { readonly status: "miss" };

export type StructuredLogger = (entry: Record<string, unknown>) => void;

function createEnvelopeSchema<T extends z.ZodTypeAny>(dataSchema: T) {
  return z.object({
    cachedAt: z.number().finite().nonnegative(),
    expiresAt: z.number().finite().nonnegative(),
    data: dataSchema,
  });
}

function toSafeErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function readCachedEntry<T>(
  bucket: R2Bucket | undefined,
  key: string,
  dataSchema: z.ZodType<T>,
  now: () => Date,
  log?: StructuredLogger,
): Promise<R2CacheReadResult<T>> {
  if (!bucket) {
    return { status: "miss" };
  }

  let rawText: string;
  try {
    const object = await bucket.get(key);
    if (object === null) {
      return { status: "miss" };
    }
    rawText = await object.text();
  } catch (error) {
    log?.({
      event: "r2_cache_read_error",
      key,
      error: toSafeErrorMessage(error),
    });
    return { status: "miss" };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch (error) {
    log?.({
      event: "r2_cache_corrupt_json",
      key,
      error: toSafeErrorMessage(error),
    });
    return { status: "miss" };
  }

  const envelopeSchema = createEnvelopeSchema(dataSchema);
  const validated = envelopeSchema.safeParse(parsedJson);
  if (!validated.success) {
    log?.({
      event: "r2_cache_schema_invalid",
      key,
      issueCount: validated.error.issues.length,
    });
    return { status: "miss" };
  }

  const currentMs = now().getTime();
  if (currentMs < validated.data.expiresAt) {
    return {
      status: "fresh",
      data: validated.data.data,
      cachedAt: validated.data.cachedAt,
    };
  }

  return {
    status: "stale",
    data: validated.data.data,
    cachedAt: validated.data.cachedAt,
  };
}

export async function writeCachedEntry<T>(
  bucket: R2Bucket | undefined,
  key: string,
  data: T,
  ttlMs: number,
  now: () => Date,
  log?: StructuredLogger,
): Promise<boolean> {
  if (!bucket) {
    return false;
  }

  const cachedAt = now().getTime();
  const expiresAt = cachedAt + ttlMs;
  const payload = JSON.stringify({
    cachedAt,
    expiresAt,
    data,
  });

  try {
    await bucket.put(key, payload, {
      httpMetadata: {
        contentType: "application/json",
      },
    });
    return true;
  } catch (error) {
    log?.({
      event: "r2_cache_write_error",
      key,
      error: toSafeErrorMessage(error),
    });
    return false;
  }
}
