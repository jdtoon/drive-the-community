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

    const rawShard = c.req.query("shard");
    const rawRegion = c.req.query("region");
    const hasShardParam = rawShard !== undefined && rawShard.trim().length > 0;
    const candidateShard = hasShardParam ? rawShard : rawRegion;

    const parsedShard = regionShardSchema.safeParse(candidateShard);
    if (!parsedShard.success) {
      throw AppError.shardRouting("Invalid or missing shard query parameter.", {
        expected: ["emea", "apac", "americas"],
      });
    }

    let forwardRequest = c.req.raw;
    if (!hasShardParam) {
      const normalizedUrl = new URL(c.req.url);
      normalizedUrl.searchParams.set("shard", parsedShard.data);
      forwardRequest = new Request(normalizedUrl.toString(), {
        method: c.req.raw.method,
        headers: c.req.raw.headers,
      });
    }

    const nightHub = getNightHubService(c.env);
    return invokeRpc("NIGHT_HUB_SERVICE", () => nightHub.fetch(forwardRequest));
  });

  return app;
}
