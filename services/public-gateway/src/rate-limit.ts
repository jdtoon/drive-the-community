import { AppError } from "@final-third/errors";
import type { MiddlewareHandler } from "hono";
import type { PublicHonoContext } from "./cors.js";
import type { PublicGatewayEnv } from "./env.js";
import { sha256Hex } from "./receipt.js";

export type PublicRateLimitBucket = "write" | "read";

export interface RateLimitInput {
  readonly bucket: PublicRateLimitBucket;
  readonly key: string;
}

export interface RateLimitResult {
  readonly success: boolean;
}

export type PublicRateLimiter = (input: RateLimitInput) => Promise<RateLimitResult>;

const LOCAL_FALLBACK_SALT = "final-third-local-dev-salt";

export function extractClientIp(headers: Headers): string {
  const cfIp = headers.get("cf-connecting-ip");
  if (cfIp !== null && cfIp.trim().length > 0) {
    return cfIp.trim();
  }
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded !== null) {
    const first = forwarded.split(",")[0]?.trim();
    if (first !== undefined && first.length > 0) {
      return first;
    }
  }
  return "unknown";
}

export function resolveRateLimitSalt(env: PublicGatewayEnv): string {
  if (typeof env.RATE_LIMIT_SALT === "string" && env.RATE_LIMIT_SALT.trim().length > 0) {
    return env.RATE_LIMIT_SALT.trim();
  }
  return LOCAL_FALLBACK_SALT;
}

export async function computeSaltedIpKey(env: PublicGatewayEnv, headers: Headers): Promise<string> {
  const salt = resolveRateLimitSalt(env);
  const ip = extractClientIp(headers);
  return sha256Hex(`${salt}:${ip}`);
}

export function createRateLimitMiddleware(
  bucket: PublicRateLimitBucket,
  customLimiter?: PublicRateLimiter,
): MiddlewareHandler<PublicHonoContext> {
  return async (c, next) => {
    const key = await computeSaltedIpKey(c.env, c.req.raw.headers);

    let result: RateLimitResult;
    if (customLimiter !== undefined) {
      result = await customLimiter({ bucket, key });
    } else {
      const binding = bucket === "write" ? c.env.RL_PUBLIC_WRITE : c.env.RL_PUBLIC_READ;
      if (binding !== undefined) {
        result = await binding.limit({ key });
      } else {
        result = { success: true };
      }
    }

    if (!result.success) {
      throw AppError.rateLimited("Too many requests. Please pause briefly and try again.", {
        bucket,
      });
    }

    await next();
  };
}
