import { AppError, toErrorResponse, tryParseAppError } from "@final-third/errors";
import type { RegionShard } from "@final-third/shard-router";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { createCorsMiddleware, type PublicHonoContext } from "./cors.js";
import { emitRequestLog, type LogSink } from "./logger.js";
import type { PublicRateLimiter } from "./rate-limit.js";
import { defaultGenerateId, defaultGenerateReceiptToken } from "./receipt.js";
import { createDuaRoutes } from "./routes/duas.js";
import { createGlobeRoutes } from "./routes/globe.js";
import { createHealthRoutes } from "./routes/health.js";
import { createQiyamRoutes } from "./routes/qiyam.js";
import { createWatchRoutes } from "./routes/watch.js";

export interface PublicAppDeps {
  readonly now?: () => Date;
  readonly generateId?: () => string;
  readonly generateReceiptToken?: (shard: RegionShard) => string;
  readonly rateLimiter?: PublicRateLimiter;
  readonly log?: LogSink;
}

function defaultLogSink(line: string): void {
  console.log(line);
}

export function createPublicApp(deps: PublicAppDeps = {}): Hono<PublicHonoContext> {
  const now = deps.now ?? (() => new Date());
  const generateId = deps.generateId ?? defaultGenerateId;
  const generateReceiptToken = deps.generateReceiptToken ?? defaultGenerateReceiptToken;
  const logSink = deps.log ?? defaultLogSink;

  const app = new Hono<PublicHonoContext>();

  app.use("*", async (c, next) => {
    const startedAt = now();
    const incomingRequestId = c.req.header("x-request-id")?.trim();
    const requestId =
      incomingRequestId !== undefined && incomingRequestId.length > 0
        ? incomingRequestId.slice(0, 64)
        : generateId();

    c.set("requestId", requestId);

    try {
      await next();
    } finally {
      if (c.res.status !== 101) {
        try {
          c.res.headers.set("X-Request-Id", requestId);
        } catch {
          const cloned = new Headers(c.res.headers);
          cloned.set("X-Request-Id", requestId);
          c.res = new Response(c.res.body, {
            status: c.res.status,
            statusText: c.res.statusText,
            headers: cloned,
          });
        }
      }
      const finishedAt = now();
      const durationMs = Math.max(0, finishedAt.getTime() - startedAt.getTime());
      const errorCode = c.get("errorCode");
      emitRequestLog(logSink, {
        ts: finishedAt.toISOString(),
        level: c.res.status >= 500 ? "error" : c.res.status >= 400 ? "warn" : "info",
        service: c.env.SERVICE_NAME || "public-gateway",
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

  app.use("*", createCorsMiddleware());

  app.route("/", createHealthRoutes());
  app.route("/", createGlobeRoutes(deps.rateLimiter));
  app.route(
    "/",
    createDuaRoutes({
      now,
      generateId,
      generateReceiptToken,
      rateLimiter: deps.rateLimiter,
    }),
  );
  app.route("/", createWatchRoutes(deps.rateLimiter));
  app.route("/", createQiyamRoutes(deps.rateLimiter));

  app.notFound((c) => {
    const requestId = c.get("requestId") || generateId();
    c.set("errorCode", "NOT_FOUND");
    const headers: Record<string, string> = {
      ...(c.get("corsHeaders") ?? {}),
      "X-Request-Id": requestId,
    };
    return toErrorResponse(AppError.notFound("Route not found."), { requestId, headers });
  });

  app.onError((err, c) => {
    const requestId = c.get("requestId") || generateId();
    const headers: Record<string, string> = {
      ...(c.get("corsHeaders") ?? {}),
      "X-Request-Id": requestId,
    };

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
