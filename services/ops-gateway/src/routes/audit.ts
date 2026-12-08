import { AppError } from "@final-third/errors";
import { listAuditEventsInputSchema } from "@final-third/rpc-types";
import { Hono } from "hono";
import { z } from "zod";
import type { OpsHonoContext } from "../cors.js";
import { getGuardianService, invokeRpc } from "../rpc-clients.js";
import { formatZodIssues } from "../validation.js";

const auditQuerySchema = listAuditEventsInputSchema.extend({
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export function createAuditRoutes(): Hono<OpsHonoContext> {
  const app = new Hono<OpsHonoContext>();

  app.get("/ops/api/audit", async (c) => {
    const parsed = auditQuerySchema.safeParse({
      shard: c.req.query("shard"),
      decision: c.req.query("decision"),
      limit: c.req.query("limit"),
      cursor: c.req.query("cursor"),
    });

    if (!parsed.success) {
      throw AppError.validation("Invalid audit query parameters.", {
        fields: formatZodIssues(parsed.error.issues),
      });
    }

    const guardian = getGuardianService(c.env);
    const events = await invokeRpc("GUARDIAN_SERVICE", () => guardian.listAuditEvents(parsed.data));
    return c.json(events, 200);
  });

  return app;
}
