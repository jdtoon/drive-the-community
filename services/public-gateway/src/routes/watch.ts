import { AppError } from "@final-third/errors";
import { duaIdSchema, listNightWatchFeedInputSchema } from "@final-third/rpc-types";
import { Hono } from "hono";
import { z } from "zod";
import type { PublicHonoContext } from "../cors.js";
import { createRateLimitMiddleware, type PublicRateLimiter } from "../rate-limit.js";
import { getDuaService, invokeRpc } from "../rpc-clients.js";
import { formatZodIssues } from "../validation.js";

const watchQuerySchema = listNightWatchFeedInputSchema.extend({
  shard: listNightWatchFeedInputSchema.shape.shard.default("emea"),
  limit: z.coerce.number().int().min(1).max(50).optional(),
  excludeIds: z.array(duaIdSchema).max(50).optional(),
});

export function createWatchRoutes(rateLimiter?: PublicRateLimiter): Hono<PublicHonoContext> {
  const app = new Hono<PublicHonoContext>();
  const readLimit = createRateLimitMiddleware("read", rateLimiter);

  app.get("/api/watch", readLimit, async (c) => {
    const rawExclude = c.req.queries("excludeIds") ?? [];
    const splitExclude = rawExclude
      .flatMap((entry) => entry.split(","))
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0);

    const parsed = watchQuerySchema.safeParse({
      shard: c.req.query("shard"),
      cursor: c.req.query("cursor"),
      limit: c.req.query("limit"),
      category: c.req.query("category"),
      excludeIds: splitExclude.length > 0 ? splitExclude : undefined,
    });

    if (!parsed.success) {
      throw AppError.validation("Invalid watch feed query parameters.", {
        fields: formatZodIssues(parsed.error.issues),
      });
    }

    const duaService = getDuaService(c.env);
    const feed = await invokeRpc("DUA_SERVICE", () => duaService.listNightWatchFeed(parsed.data));
    return c.json(feed, 200);
  });

  return app;
}
