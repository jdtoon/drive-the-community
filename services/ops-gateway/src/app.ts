import { AppError, toErrorResponse, tryParseAppError } from "@final-third/errors";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import type { JWTVerifyGetKey } from "jose";
import {
  type AccessJwtVerifier,
  createAccessAuthMiddleware,
  requireModeratorRole,
} from "./access-auth.js";
import { createOpsCorsMiddleware, type OpsHonoContext } from "./cors.js";
import { emitRequestLog, type LogSink } from "./logger.js";
import { createOpsRateLimitMiddleware, type OpsRateLimiter } from "./rate-limit.js";
import { createAuditRoutes } from "./routes/audit.js";
import { createControlsRoutes } from "./routes/controls.js";
import { createOpsHealthRoutes } from "./routes/health.js";
import { createQueueRoutes } from "./routes/queue.js";
import { createTelemetryRoutes } from "./routes/telemetry.js";
import {
  applyOpsSecurityHeaders,
  mergeVaryHeader,
  OPS_SECURITY_HEADERS,
} from "./security-headers.js";

export interface OpsAppDeps {
  readonly now?: () => Date;
  readonly generateId?: () => string;
  readonly rateLimiter?: OpsRateLimiter;
  readonly verifyAccessJwt?: AccessJwtVerifier;
  readonly getKey?: JWTVerifyGetKey;
  readonly log?: LogSink;
}

function defaultLogSink(line: string): void {
  console.log(line);
}

export function createOpsApp(deps: OpsAppDeps = {}): Hono<OpsHonoContext> {
  const now = deps.now ?? (() => new Date());
  const generateId = deps.generateId ?? (() => crypto.randomUUID());
  const logSink = deps.log ?? defaultLogSink;

  const app = new Hono<OpsHonoContext>();

  app.use("*", async (c, next) => {
    const startedAt = now();
    const incomingRequestId = c.req.header("x-request-id")?.trim();
    const requestId =
      incomingRequestId !== undefined && incomingRequestId.length > 0
        ? incomingRequestId.slice(0, 64)
        : generateId();

    c.set("requestId", requestId);

    const shouldVaryAccessJwt = c.req.path.startsWith("/ops/api/") && c.req.method !== "OPTIONS";

    try {
      await next();
    } finally {
      try {
        applyOpsSecurityHeaders(c.res.headers);
        c.res.headers.set("X-Request-Id", requestId);
        if (shouldVaryAccessJwt) {
          mergeVaryHeader(c.res.headers, "Cf-Access-Jwt-Assertion");
        }
      } catch {
        const cloned = new Headers(c.res.headers);
        applyOpsSecurityHeaders(cloned);
        cloned.set("X-Request-Id", requestId);
        if (shouldVaryAccessJwt) {
          mergeVaryHeader(cloned, "Cf-Access-Jwt-Assertion");
        }
        c.res = new Response(c.res.body, {
          status: c.res.status,
          statusText: c.res.statusText,
          headers: cloned,
        });
      }

      const finishedAt = now();
      const durationMs = Math.max(0, finishedAt.getTime() - startedAt.getTime());
      const errorCode = c.get("errorCode");
      emitRequestLog(logSink, {
        ts: finishedAt.toISOString(),
        level: c.res.status >= 500 ? "error" : c.res.status >= 400 ? "warn" : "info",
        service: c.env.SERVICE_NAME || "ops-gateway",
        env: c.env.ENVIRONMENT || "local",
        requestId,
        method: c.req.method,
        path: c.req.path,
        status: c.res.status,
        durationMs,
        ...(errorCode !== undefined ? { errorCode } : {}),
      });
    }
  });

  app.use("*", createOpsCorsMiddleware());
  app.route("/", createOpsHealthRoutes());

  app.use(
    "/ops/api/*",
    createAccessAuthMiddleware({
      getKey: deps.getKey,
      verifyAccessJwt: deps.verifyAccessJwt,
    }),
  );
  const enforceModeratorOnWrites = requireModeratorRole();
  app.use("/ops/api/*", async (c, next) => {
    const method = c.req.method.toUpperCase();
    if (method === "POST" || method === "PUT" || method === "PATCH" || method === "DELETE") {
      return enforceModeratorOnWrites(c, next);
    }
    await next();
  });
  app.use("/ops/api/*", createOpsRateLimitMiddleware(deps.rateLimiter));

  app.route("/", createQueueRoutes(now));
  app.route("/", createAuditRoutes());
  app.route("/", createTelemetryRoutes());
  app.route("/", createControlsRoutes(now));

  app.notFound((c) => {
    const requestId = c.get("requestId") || generateId();
    c.set("errorCode", "NOT_FOUND");
    const headers = new Headers({
      ...OPS_SECURITY_HEADERS,
      ...(c.get("corsHeaders") ?? {}),
      "X-Request-Id": requestId,
    });
    if (c.req.path.startsWith("/ops/api/") && c.req.method !== "OPTIONS") {
      mergeVaryHeader(headers, "Cf-Access-Jwt-Assertion");
    }
    return toErrorResponse(AppError.notFound("Route not found."), { requestId, headers });
  });

  app.onError((err, c) => {
    const requestId = c.get("requestId") || generateId();
    const headers = new Headers({
      ...OPS_SECURITY_HEADERS,
      ...(c.get("corsHeaders") ?? {}),
      "X-Request-Id": requestId,
    });
    if (c.req.path.startsWith("/ops/api/") && c.req.method !== "OPTIONS") {
      mergeVaryHeader(headers, "Cf-Access-Jwt-Assertion");
    }

    let normalizedError: unknown = err;
    if (err instanceof HTTPException && err.status === 400) {
      normalizedError = AppError.validation("Invalid request payload.");
    }

    const parsed = tryParseAppError(normalizedError);
    c.set("errorCode", parsed?.code ?? "INTERNAL_ERROR");

    return toErrorResponse(parsed ?? normalizedError, { requestId, headers });
  });

  return app;
}
