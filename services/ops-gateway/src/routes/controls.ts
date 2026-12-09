import { AppError } from "@final-third/errors";
import { regionControlSchema, regionShardSchema } from "@final-third/rpc-types";
import { Hono } from "hono";
import { requireModeratorRole } from "../access-auth.js";
import type { OpsHonoContext } from "../cors.js";
import { getGuardianService, invokeRpc } from "../rpc-clients.js";
import { validateJson } from "../validation.js";

export function createControlsRoutes(now: () => Date): Hono<OpsHonoContext> {
  const app = new Hono<OpsHonoContext>();

  app.get("/ops/api/controls", async (c) => {
    const guardian = getGuardianService(c.env);
    const snapshot = await invokeRpc("GUARDIAN_SERVICE", () => guardian.getRegionControls());
    return c.json(snapshot, 200);
  });

  app.put(
    "/ops/api/controls/:shard",
    requireModeratorRole(),
    validateJson(regionControlSchema),
    async (c) => {
      const parsedShard = regionShardSchema.safeParse(c.req.param("shard"));
      if (!parsedShard.success) {
        throw AppError.shardRouting("Invalid region shard parameter.", {
          expected: ["emea", "apac", "americas"],
        });
      }

      const moderatorId = c.get("moderatorId");
      if (moderatorId === undefined || moderatorId.length === 0) {
        throw AppError.unauthorized("Missing authenticated moderator identity.");
      }

      const body = c.req.valid("json");
      const guardian = getGuardianService(c.env);
      const updated = await invokeRpc("GUARDIAN_SERVICE", () =>
        guardian.setRegionControl({
          shard: parsedShard.data,
          slowMode: body.slowMode,
          ...(body.slowModeSeconds !== undefined ? { slowModeSeconds: body.slowModeSeconds } : {}),
          paused: body.paused,
          reasonNote: body.reasonNote,
          moderatorId,
          updatedAt: now().toISOString(),
        }),
      );

      return c.json(updated, 200);
    },
  );

  return app;
}
