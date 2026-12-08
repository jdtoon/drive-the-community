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
