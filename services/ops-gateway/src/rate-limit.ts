import { AppError } from "@final-third/errors";
import type { MiddlewareHandler } from "hono";
import type { OpsHonoContext } from "./cors.js";
import type { OpsGatewayEnv } from "./env.js";

export interface OpsRateLimitInput {
  readonly key: string;
}

export interface OpsRateLimitResult {
  readonly success: boolean;
}

export type OpsRateLimiter = (input: OpsRateLimitInput) => Promise<OpsRateLimitResult>;

const LOCAL_FALLBACK_SALT = "final-third-local-ops-dev-salt";

function bytesToHex(bytes: Uint8Array): string {
  let out = "";
  for (const byte of bytes) {
    out += byte.toString(16).padStart(2, "0");
  }
  return out;
}

async function sha256Hex(value: string): Promise<string> {
  const encoded = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return bytesToHex(new Uint8Array(digest));
}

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

export function resolveRateLimitSalt(env: OpsGatewayEnv): string {
  if (typeof env.RATE_LIMIT_SALT === "string" && env.RATE_LIMIT_SALT.trim().length > 0) {
    return env.RATE_LIMIT_SALT.trim();
  }
  return LOCAL_FALLBACK_SALT;
}

export async function computeSaltedIpKey(env: OpsGatewayEnv, headers: Headers): Promise<string> {
  const salt = resolveRateLimitSalt(env);
  const ip = extractClientIp(headers);
  return sha256Hex(`${salt}:${ip}`);
}

export function createOpsRateLimitMiddleware(
  customLimiter?: OpsRateLimiter,
): MiddlewareHandler<OpsHonoContext> {
  return async (c, next) => {
    const key = await computeSaltedIpKey(c.env, c.req.raw.headers);

    let result: OpsRateLimitResult;
    if (customLimiter !== undefined) {
      result = await customLimiter({ key });
    } else if (c.env.RL_OPS !== undefined) {
      result = await c.env.RL_OPS.limit({ key });
    } else {
      result = { success: true };
    }

    if (!result.success) {
      throw AppError.rateLimited("Too many operator requests. Please pause briefly.");
    }

    await next();
  };
}
