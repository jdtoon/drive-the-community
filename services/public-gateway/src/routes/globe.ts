import { AppError } from "@final-third/errors";
import { globeSnapshotInputSchema, regionShardSchema } from "@final-third/rpc-types";
import { Hono } from "hono";
import type { PublicHonoContext } from "../cors.js";
import { createRateLimitMiddleware, type PublicRateLimiter } from "../rate-limit.js";
import { getNightHubService, invokeRpc } from "../rpc-clients.js";
import { validateQuery } from "../validation.js";

export function createGlobeRoutes(rateLimiter?: PublicRateLimiter): Hono<PublicHonoContext> {
  const app = new Hono<PublicHonoContext>();
  const readLimit = createRateLimitMiddleware("read", rateLimiter);

  app.get("/api/globe/snapshot", readLimit, validateQuery(globeSnapshotInputSchema), async (c) => {
    const query = c.req.valid("query");
    const nightHub = getNightHubService(c.env);
    const snapshot = await invokeRpc("NIGHT_HUB_SERVICE", () =>
      nightHub.getGlobePresenceSnapshot(
        query.shard !== undefined ? { shard: query.shard } : undefined,
      ),
    );
    return c.json(snapshot, 200);
  });

  app.get("/api/globe/ws", readLimit, async (c) => {
    const upgrade = c.req.header("upgrade");
    if (upgrade === undefined || upgrade.toLowerCase() !== "websocket") {
      throw AppError.validation("Expected Upgrade: websocket header.");
    }

    const shardParam = c.req.query("shard");
    const parsedShard = regionShardSchema.safeParse(shardParam);
    if (!parsedShard.success) {
      throw AppError.shardRouting("Invalid or missing shard query parameter.", {
        expected: ["emea", "apac", "americas"],
      });
    }

    const nightHub = getNightHubService(c.env);
    return invokeRpc("NIGHT_HUB_SERVICE", () => nightHub.fetch(c.req.raw));
  });

  return app;
}
