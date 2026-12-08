import { AppError, type AppErrorCode, tryParseAppError } from "@final-third/errors";
import type { EvaluateSubmissionInput } from "@final-third/rpc-types";
import { expect } from "vitest";

export const SUBMITTED_AT = "2026-12-08T02:00:00.000Z";
export const DECIDED_AT = "2026-12-08T02:15:00.000Z";
export const UPDATED_AT = "2026-12-08T02:30:00.000Z";

export function createSeqIdGenerator(prefix = "evt-test"): () => string {
  let seq = 0;
  return () => {
    seq += 1;
    return `${prefix}-${String(seq).padStart(6, "0")}`;
  };
}

export function buildEvaluateInput(
  overrides: Partial<EvaluateSubmissionInput> = {},
): EvaluateSubmissionInput {
  return {
    text: "Ya Allah grant ease, mercy, and peace to all hearts tonight.",
    category: "healing",
    shard: "emea",
    submittedAt: SUBMITTED_AT,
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
  expect((caught as { constructor?: { name?: string } })?.constructor?.name).toBe("AppError");
  const parsed = tryParseAppError(caught);
  expect(parsed).not.toBeNull();
  expect(parsed?.code).toBe(expectedCode);
  return parsed as AppError;
}
