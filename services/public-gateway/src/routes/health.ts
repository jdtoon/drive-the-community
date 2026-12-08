import type { HealthResponse } from "@final-third/rpc-types";
import { Hono } from "hono";
import type { PublicHonoContext } from "../cors.js";

const APP_VERSION = "0.1.0";

export function createHealthRoutes(): Hono<PublicHonoContext> {
  const app = new Hono<PublicHonoContext>();

  app.get("/health", (c) => {
    const body: HealthResponse = {
      status: "ok",
      service: c.env.SERVICE_NAME || "public-gateway",
      version: APP_VERSION,
      env: c.env.ENVIRONMENT || "local",
    };
    return c.json(body, 200);
  });

  return app;
}
