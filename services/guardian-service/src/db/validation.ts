import { AppError } from "@final-third/errors";
import type { z } from "zod";
import type { GuardianServiceEnv } from "../env.js";

const MS_PER_DAY = 86_400_000;
const MS_PER_HOUR = 3_600_000;
const MS_PER_MINUTE = 60_000;
const BASE36_EPOCH_RE = /^-?[0-9a-z]{1,16}$/;
const CURSOR_ID_RE = /^[0-9A-Za-z][0-9A-Za-z_-]{0,95}$/;
const MAX_CURSOR_LENGTH = 128;

export function resolveAuditDb(env: GuardianServiceEnv): D1Database {
  if (env.DIRECTORY_AUDIT_DB === undefined) {
    throw AppError.upstreamUnavailable("D1 DIRECTORY_AUDIT_DB binding is not configured.");
  }
  return env.DIRECTORY_AUDIT_DB;
}

export function parseRpcInput<T extends z.ZodType>(
  schema: T,
  input: unknown,
  contextLabel: string,
): z.output<T> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    throw AppError.validation(`Invalid ${contextLabel} input.`, {
      fields: parsed.error.issues.slice(0, 10).map((issue) => ({
        path: issue.path.map(String).join(".") || "input",
        message: issue.message,
      })),
    });
  }
  return parsed.data;
}

export function epochMsToIso(epochMs: number): string {
  if (!Number.isFinite(epochMs) || !Number.isSafeInteger(epochMs)) {
    throw AppError.validation("Invalid timestamp value.");
  }

  const days = Math.floor(epochMs / MS_PER_DAY);
  const msOfDay = epochMs - days * MS_PER_DAY;

  const hours = Math.floor(msOfDay / MS_PER_HOUR);
  const remHours = msOfDay - hours * MS_PER_HOUR;
  const minutes = Math.floor(remHours / MS_PER_MINUTE);
  const remMinutes = remHours - minutes * MS_PER_MINUTE;
  const seconds = Math.floor(remMinutes / 1000);
  const millis = remMinutes - seconds * 1000;

  // Howard Hinnant civil-from-days algorithm (pure integer math, no Date constructor)
  const z = days + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor(
    (doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365,
  );
  let year = yoe + era * 400;
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const month = mp + (mp < 10 ? 3 : -9);
  if (month <= 2) {
    year += 1;
  }

  if (year < 0 || year > 9999) {
    throw AppError.validation("Timestamp year out of ISO-8601 range.");
  }

  const yyyy = String(year).padStart(4, "0");
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  const hh = String(hours).padStart(2, "0");
  const min = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  const sss = String(millis).padStart(3, "0");
  return `${yyyy}-${mm}-${dd}T${hh}:${min}:${ss}.${sss}Z`;
}

export function canonicalizeIsoUtc(iso: string): string {
  const parsedMs = Date.parse(iso);
  if (!Number.isFinite(parsedMs)) {
    throw AppError.validation("Invalid ISO-8601 timestamp.");
  }
  return epochMsToIso(parsedMs);
}

export interface DecodedKeysetCursor {
  readonly createdAt: string;
  readonly id: string;
}

export function encodeKeysetCursor(createdAt: string, id: string): string {
  const epochMs = Date.parse(createdAt);
  if (!Number.isSafeInteger(epochMs) || !CURSOR_ID_RE.test(id)) {
    throw AppError.validation("Invalid pagination cursor.");
  }
  const encoded = `${epochMs.toString(36)}.${id}`;
  if (encoded.length > MAX_CURSOR_LENGTH) {
    throw AppError.validation("Invalid pagination cursor.");
  }
  return encoded;
}

export function decodeKeysetCursor(cursor: string): DecodedKeysetCursor {
  if (cursor.length === 0 || cursor.length > MAX_CURSOR_LENGTH) {
    throw AppError.validation("Invalid pagination cursor.");
  }
  const parts = cursor.split(".");
  if (parts.length !== 2) {
    throw AppError.validation("Invalid pagination cursor.");
  }
  const [rawEpoch, rawId] = parts;
  if (rawEpoch === undefined || !BASE36_EPOCH_RE.test(rawEpoch)) {
    throw AppError.validation("Invalid pagination cursor.");
  }
  const epochMs = Number.parseInt(rawEpoch, 36);
  if (!Number.isSafeInteger(epochMs) || epochMs.toString(36) !== rawEpoch) {
    throw AppError.validation("Invalid pagination cursor.");
  }

  let createdAt: string;
  try {
    createdAt = epochMsToIso(epochMs);
  } catch {
    throw AppError.validation("Invalid pagination cursor.");
  }

  if (rawId === undefined || !CURSOR_ID_RE.test(rawId)) {
    throw AppError.validation("Invalid pagination cursor.");
  }

  return {
    createdAt,
    id: rawId,
  };
}
