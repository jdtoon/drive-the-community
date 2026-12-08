import { AppError, type AppErrorCode, tryParseAppError } from "@final-third/errors";
import type { SubmitApprovedDuaInput, SubmitHeldDuaInput } from "@final-third/rpc-types";
import { expect } from "vitest";

export const FIXED_NOW = new Date("2026-12-08T03:00:00.000Z");
export const CREATED_AT = "2026-12-08T02:00:00.000Z";
export const EXPIRES_AT = "2026-12-10T02:00:00.000Z";

export function makeHash(hexChar: string): string {
  return hexChar.repeat(64);
}

export function buildApprovedInput(
  overrides: Partial<SubmitApprovedDuaInput> = {},
): SubmitApprovedDuaInput {
  return {
    duaId: "emea_01JTESTDUA000001",
    shard: "emea",
    category: "healing",
    text: "Ya Allah grant ease, mercy, and peace to all hearts tonight.",
    cityLabel: "Cairo",
    lat: 30.0444,
    lon: 31.2357,
    receiptHash: makeHash("a"),
    createdAt: CREATED_AT,
    expiresAt: EXPIRES_AT,
    ...overrides,
  };
}

export function buildHeldInput(overrides: Partial<SubmitHeldDuaInput> = {}): SubmitHeldDuaInput {
  return {
    duaId: "emea_01JHELDDUA000001",
    shard: "emea",
    category: "guidance",
    text: "Ya Allah guide our community through this difficult night.",
    cityLabel: "London",
    lat: 51.5072,
    lon: -0.1276,
    receiptHash: makeHash("b"),
    createdAt: CREATED_AT,
    expiresAt: EXPIRES_AT,
    auditEventId: "11111111-2222-4333-8444-555555555555",
    reasonCode: "BORDERLINE_TONE",
    ...overrides,
  };
}

export async function expectAppError(
  action: () => Promise<unknown>,
  expectedCode: AppErrorCode,
): Promise<AppError> {
  let caught: unknown;
  try {
    await action();
  } catch (err) {
    caught = err;
  }

  expect(caught).toBeInstanceOf(AppError);
  expect(caught?.constructor?.name).toBe("AppError");
  const parsed = tryParseAppError(caught);
  expect(parsed).not.toBeNull();
  expect(parsed?.code).toBe(expectedCode);
  return parsed as AppError;
}
