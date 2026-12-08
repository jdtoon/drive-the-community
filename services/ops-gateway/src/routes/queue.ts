import { AppError, fromShardRoutingError } from "@final-third/errors";
import { listReviewQueueInputSchema, modDecisionSchema } from "@final-third/rpc-types";
import { shardFromDuaId } from "@final-third/shard-router";
import { Hono } from "hono";
import { z } from "zod";
import { requireModeratorRole } from "../access-auth.js";
import type { OpsHonoContext } from "../cors.js";
import { getDuaService, getGuardianService, invokeRpc } from "../rpc-clients.js";
import { formatZodIssues, validateJson } from "../validation.js";

const queueQuerySchema = listReviewQueueInputSchema.extend({
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

const queueItemIdSchema = z.string().trim().min(1).max(128);

export function createQueueRoutes(now: () => Date): Hono<OpsHonoContext> {
  const app = new Hono<OpsHonoContext>();

  app.get("/ops/api/queue", async (c) => {
    const parsed = queueQuerySchema.safeParse({
      shard: c.req.query("shard"),
      status: c.req.query("status"),
      limit: c.req.query("limit"),
      cursor: c.req.query("cursor"),
    });

    if (!parsed.success) {
      throw AppError.validation("Invalid queue query parameters.", {
        fields: formatZodIssues(parsed.error.issues),
      });
    }

    const guardian = getGuardianService(c.env);
    const queue = await invokeRpc("GUARDIAN_SERVICE", () => guardian.listReviewQueue(parsed.data));
    return c.json(queue, 200);
  });

  app.post(
    "/ops/api/queue/:id/decision",
    requireModeratorRole(),
    validateJson(modDecisionSchema),
    async (c) => {
      const parsedId = queueItemIdSchema.safeParse(c.req.param("id"));
      if (!parsedId.success) {
        throw AppError.validation("Invalid queue item ID.");
      }
      const queueItemId = parsedId.data;
      const body = c.req.valid("json");

      const duaShard = shardFromDuaId(body.duaId);
      if (!duaShard.ok) {
        throw fromShardRoutingError(duaShard.error);
      }
      if (duaShard.value !== body.shard) {
        throw AppError.shardRouting("Dua ID shard prefix does not match target shard.", {
          expectedShard: duaShard.value,
          providedShard: body.shard,
        });
      }

      const moderatorId = c.get("moderatorId");
      if (moderatorId === undefined || moderatorId.length === 0) {
        throw AppError.unauthorized("Missing authenticated moderator identity.");
      }

      const decidedAt = now().toISOString();
      const guardian = getGuardianService(c.env);
      const decision = await invokeRpc("GUARDIAN_SERVICE", () =>
        guardian.recordModDecision({
          queueItemId,
          duaId: body.duaId,
          shard: body.shard,
          resolution: body.resolution,
          moderatorId,
          reasonNote: body.reasonNote,
          decidedAt,
        }),
      );

      const duaService = getDuaService(c.env);
      const resolution = await invokeRpc("DUA_SERVICE", () =>
        duaService.resolveModerationItem({
          duaId: body.duaId,
          shard: body.shard,
          resolution: body.resolution,
          moderatorId,
          reasonNote: body.reasonNote,
          resolvedAt: decidedAt,
        }),
      );

      return c.json({ decision, resolution }, 200);
    },
  );

  return app;
}
