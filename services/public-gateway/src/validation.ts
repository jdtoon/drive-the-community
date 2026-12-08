import { AppError } from "@final-third/errors";
import { zValidator } from "@hono/zod-validator";
import type { z } from "zod";

export function formatZodIssues(
  issues: readonly { readonly path: readonly PropertyKey[]; readonly message: string }[],
): readonly { readonly path: string; readonly message: string }[] {
  return issues.slice(0, 10).map((issue) => ({
    path: issue.path.map(String).join(".") || "input",
    message: issue.message,
  }));
}

export function validateJson<T extends z.ZodType>(schema: T) {
  return zValidator("json", schema, (result) => {
    if (!result.success) {
      throw AppError.validation("Invalid request payload.", {
        fields: formatZodIssues(result.error.issues),
      });
    }
  });
}

export function validateQuery<T extends z.ZodType>(schema: T) {
  return zValidator("query", schema, (result) => {
    if (!result.success) {
      throw AppError.validation("Invalid query parameters.", {
        fields: formatZodIssues(result.error.issues),
      });
    }
  });
}

export async function parseOptionalJson<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<z.output<T>> {
  const raw = await request.text();
  let parsedJson: unknown = {};
  if (raw.trim().length > 0) {
    try {
      parsedJson = JSON.parse(raw);
    } catch {
      throw AppError.validation("Malformed JSON request body.");
    }
  }
  const result = schema.safeParse(parsedJson);
  if (!result.success) {
    throw AppError.validation("Invalid request payload.", {
      fields: formatZodIssues(result.error.issues),
    });
  }
  return result.data;
}
