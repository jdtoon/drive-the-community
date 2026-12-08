import { AppError } from "@final-third/errors";
import type { MiddlewareHandler } from "hono";
import type { OpsGatewayEnv } from "./env.js";
import { OPS_SECURITY_HEADERS } from "./security-headers.js";

export interface OpsAppVariables {
  requestId: string;
  errorCode?: string;
  moderatorId?: string;
  role?: "moderator" | "auditor";
  corsHeaders?: Readonly<Record<string, string>>;
}

export interface OpsHonoContext {
  Bindings: OpsGatewayEnv;
  Variables: OpsAppVariables;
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

export function buildOpsCorsHeaders(origin: string): Readonly<Record<string, string>> {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Cf-Access-Jwt-Assertion, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export function createOpsCorsMiddleware(): MiddlewareHandler<OpsHonoContext> {
  return async (c, next) => {
    const origin = c.req.header("origin");
    if (origin === undefined || origin.trim().length === 0) {
      if (c.req.method === "OPTIONS") {
        return new Response(null, {
          status: 204,
          headers: OPS_SECURITY_HEADERS,
        });
      }
      await next();
      return;
    }

    const allowedOrigins = parseAllowedOrigins(c.env.ALLOWED_ORIGINS);
    if (!allowedOrigins.has(origin)) {
      throw AppError.forbidden("Origin is not allowed.");
    }

    const corsHeaders = buildOpsCorsHeaders(origin);
    c.set("corsHeaders", corsHeaders);
    for (const [header, value] of Object.entries(corsHeaders)) {
      c.header(header, value);
    }

    if (c.req.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          ...OPS_SECURITY_HEADERS,
          ...corsHeaders,
        },
      });
    }

    await next();
  };
}
