import { AppError } from "@final-third/errors";
import type { MiddlewareHandler } from "hono";
import type { PublicGatewayEnv } from "./env.js";

export interface PublicAppVariables {
  requestId: string;
  errorCode?: string;
  corsHeaders?: Readonly<Record<string, string>>;
}

export interface PublicHonoContext {
  Bindings: PublicGatewayEnv;
  Variables: PublicAppVariables;
}

export function parseAllowedOrigins(raw: string | undefined): ReadonlySet<string> {
  if (typeof raw !== "string" || raw.trim().length === 0) {
    return new Set();
  }
  const origins = new Set<string>();
  for (const part of raw.split(",")) {
    const trimmed = part.trim();
    if (trimmed.length > 0) {
      origins.add(trimmed);
    }
  }
  return origins;
}

export function buildAllowedCorsHeaders(origin: string): Readonly<Record<string, string>> {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export function createCorsMiddleware(): MiddlewareHandler<PublicHonoContext> {
  return async (c, next) => {
    const origin = c.req.header("origin");
    if (origin === undefined || origin.trim().length === 0) {
      if (c.req.method === "OPTIONS") {
        return c.body(null, 204);
      }
      await next();
      return;
    }

    const allowedOrigins = parseAllowedOrigins(c.env.ALLOWED_ORIGINS);
    if (!allowedOrigins.has(origin)) {
      throw AppError.forbidden("Origin is not allowed.");
    }

    const corsHeaders = buildAllowedCorsHeaders(origin);
    c.set("corsHeaders", corsHeaders);
    for (const [header, value] of Object.entries(corsHeaders)) {
      c.header(header, value);
    }

    if (c.req.method === "OPTIONS") {
      return c.body(null, 204);
    }

    await next();
  };
}
