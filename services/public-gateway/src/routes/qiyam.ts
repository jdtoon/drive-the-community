import { AppError } from "@final-third/errors";
import { getQiyamPassagesInputSchema, type QiyamContentResponse } from "@final-third/rpc-types";
import { Hono } from "hono";
import { z } from "zod";
import type { PublicHonoContext } from "../cors.js";
import { createRateLimitMiddleware, type PublicRateLimiter } from "../rate-limit.js";
import { getContentService, invokeRpc } from "../rpc-clients.js";
import { formatZodIssues } from "../validation.js";

const qiyamQuerySchema = getQiyamPassagesInputSchema.extend({
  limit: z.coerce.number().int().min(1).max(30).optional(),
});

export function createQiyamRoutes(rateLimiter?: PublicRateLimiter): Hono<PublicHonoContext> {
  const app = new Hono<PublicHonoContext>();
  const readLimit = createRateLimitMiddleware("read", rateLimiter);

  app.get("/api/qiyam/content", readLimit, async (c) => {
    const parsed = qiyamQuerySchema.safeParse({
      tab: c.req.query("tab"),
      limit: c.req.query("limit"),
    });

    if (!parsed.success) {
      throw AppError.validation("Invalid qiyam content query parameters.", {
        fields: formatZodIssues(parsed.error.issues),
      });
    }

    const contentService = getContentService(c.env);
    const [passages, charityCard] = await invokeRpc("CONTENT_SERVICE", () =>
      Promise.all([
        contentService.getQiyamPassages(parsed.data),
        contentService.getOptionalCharityCard(),
      ]),
    );

    const payload: QiyamContentResponse = {
      passages,
      charityCard,
    };
    return c.json(payload, 200);
  });

  return app;
}
