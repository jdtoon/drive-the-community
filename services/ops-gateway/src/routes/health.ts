import type { HealthResponse } from "@final-third/rpc-types";
import { Hono } from "hono";
import type { OpsHonoContext } from "../cors.js";

const APP_VERSION = "0.1.0";

export function createOpsHealthRoutes(): Hono<OpsHonoContext> {
  const app = new Hono<OpsHonoContext>();

  app.get("/health", (c) => {
    const body: HealthResponse = {
      status: "ok",
      service: c.env.SERVICE_NAME || "ops-gateway",
      version: APP_VERSION,
      env: c.env.ENVIRONMENT || "local",
    };
    return c.json(body, 200);
  });

  return app;
}
