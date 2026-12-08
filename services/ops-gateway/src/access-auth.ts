import { AppError } from "@final-third/errors";
import type { MiddlewareHandler } from "hono";
import { createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from "jose";
import type { OpsHonoContext } from "./cors.js";
import type { OpsGatewayEnv } from "./env.js";

export interface VerifiedAccessPrincipal {
  readonly moderatorId: string;
  readonly issuer: string;
  readonly audience: string;
}

export interface VerifyAccessJwtInput {
  readonly token: string;
  readonly issuer: string;
  readonly audience: string;
  readonly jwksUrl: string;
}

export type AccessJwtVerifier = (input: VerifyAccessJwtInput) => Promise<VerifiedAccessPrincipal>;

export interface AccessAuthOptions {
  readonly getKey?: JWTVerifyGetKey;
  readonly verifyAccessJwt?: AccessJwtVerifier;
}

const jwksCache = new Map<string, JWTVerifyGetKey>();

function getRemoteJwks(jwksUrl: string): JWTVerifyGetKey {
  const existing = jwksCache.get(jwksUrl);
  if (existing !== undefined) {
    return existing;
  }
  const created = createRemoteJWKSet(new URL(jwksUrl));
  jwksCache.set(jwksUrl, created);
  return created;
}

export function resolveJwksUrl(env: OpsGatewayEnv, issuer: string): string {
  const explicit = env.ACCESS_JWKS_URL?.trim();
  if (explicit !== undefined && explicit.length > 0) {
    return explicit;
  }
  return `${issuer.replace(/\/$/, "")}/cdn-cgi/access/certs`;
}

export function extractAccessToken(headers: Headers): string | null {
  const headerToken = headers.get("cf-access-jwt-assertion")?.trim();
  if (headerToken !== undefined && headerToken.length > 0) {
    return headerToken;
  }

  const cookieHeader = headers.get("cookie");
  if (cookieHeader === null || cookieHeader.trim().length === 0) {
    return null;
  }

  for (const part of cookieHeader.split(";")) {
    const eqIndex = part.indexOf("=");
    if (eqIndex <= 0) {
      continue;
    }
    const name = part.slice(0, eqIndex).trim();
    if (name === "CF_Authorization") {
      const val = part.slice(eqIndex + 1).trim();
      if (val.length > 0) {
        return val;
      }
    }
  }

  return null;
}

export async function verifyCloudflareAccessJwt(
  input: VerifyAccessJwtInput,
  getKeyOverride?: JWTVerifyGetKey,
): Promise<VerifiedAccessPrincipal> {
  const keyProvider = getKeyOverride ?? getRemoteJwks(input.jwksUrl);

  let payload: Readonly<Record<string, unknown>>;
  try {
    const verified = await jwtVerify(input.token, keyProvider, {
      issuer: input.issuer,
      audience: input.audience,
    });
    payload = verified.payload as Readonly<Record<string, unknown>>;
  } catch {
    throw AppError.unauthorized("Invalid or expired Cloudflare Access token.");
  }

  const sub = typeof payload.sub === "string" ? payload.sub.trim() : "";
  const email = typeof payload.email === "string" ? payload.email.trim() : "";
  const moderatorId = sub.length > 0 ? sub : email;

  if (moderatorId.length === 0) {
    throw AppError.unauthorized("Cloudflare Access token is missing subject claim.");
  }

  return {
    moderatorId,
    issuer: input.issuer,
    audience: input.audience,
  };
}

export function createAccessAuthMiddleware(
  options: AccessAuthOptions = {},
): MiddlewareHandler<OpsHonoContext> {
  return async (c, next) => {
    const audience = c.env.ACCESS_AUD?.trim() ?? "";
    if (audience.length === 0) {
      throw AppError.unauthorized("Cloudflare Access audience is not configured.");
    }

    const issuer = c.env.ACCESS_ISSUER?.trim() ?? "";
    if (issuer.length === 0) {
      throw AppError.unauthorized("Cloudflare Access issuer is not configured.");
    }

    const token = extractAccessToken(c.req.raw.headers);
    if (token === null) {
      throw AppError.unauthorized("Missing Cloudflare Access assertion.");
    }

    const jwksUrl = resolveJwksUrl(c.env, issuer);
    const principal =
      options.verifyAccessJwt !== undefined
        ? await options.verifyAccessJwt({ token, issuer, audience, jwksUrl })
        : await verifyCloudflareAccessJwt({ token, issuer, audience, jwksUrl }, options.getKey);

    c.set("moderatorId", principal.moderatorId);
    await next();
  };
}
