import { AppError } from "@final-third/errors";
import { getTelemetrySummaryInputSchema, type OpsSessionResponse } from "@final-third/rpc-types";
import { Hono } from "hono";
import type { OpsHonoContext } from "../cors.js";
import { getGuardianService, invokeRpc } from "../rpc-clients.js";
import { formatZodIssues } from "../validation.js";

async function redactSubjectLabel(subject: string, role: "moderator" | "auditor"): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(subject));
  let hex = "";
  for (const byte of new Uint8Array(digest)) {
    hex += byte.toString(16).padStart(2, "0");
  }
  const prefix = role === "moderator" ? "mod" : "aud";
  return `${prefix}_${hex.slice(0, 8)}`;
}

export function createTelemetryRoutes(): Hono<OpsHonoContext> {
  const app = new Hono<OpsHonoContext>();

  app.get("/ops/api/telemetry", async (c) => {
    const parsed = getTelemetrySummaryInputSchema.safeParse({
      shard: c.req.query("shard"),
    });

    if (!parsed.success) {
      throw AppError.validation("Invalid telemetry query parameters.", {
        fields: formatZodIssues(parsed.error.issues),
      });
    }

    const guardian = getGuardianService(c.env);
    const summary = await invokeRpc("GUARDIAN_SERVICE", () =>
      guardian.getTelemetrySummary(parsed.data),
    );
    return c.json(summary, 200);
  });

  app.get("/ops/api/session", async (c) => {
    const moderatorId = c.get("moderatorId");
    if (moderatorId === undefined || moderatorId.length === 0) {
      throw AppError.unauthorized("Missing authenticated Access principal.");
    }
    const role = c.get("role") ?? "auditor";
    const subjectLabel = await redactSubjectLabel(moderatorId, role);

    const body: OpsSessionResponse = {
      authenticated: true,
      role,
      subjectLabel,
    };
    return c.json(body, 200);
  });

  return app;
}
