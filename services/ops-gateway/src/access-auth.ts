import { AppError } from "@final-third/errors";
import type { OpsRole } from "@final-third/rpc-types";
import type { MiddlewareHandler } from "hono";
import { createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from "jose";
import type { OpsHonoContext } from "./cors.js";
import type { OpsGatewayEnv } from "./env.js";

export interface VerifiedAccessPrincipal {
  readonly moderatorId: string;
  readonly role: OpsRole;
  readonly issuer: string;
  readonly audience: string;
}

export interface VerifyAccessJwtInput {
  readonly token: string;
  readonly issuer: string;
  readonly audience: string;
  readonly jwksUrl: string;
  readonly moderatorSubjects?: string;
  readonly auditorSubjects?: string;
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

function parseCsvList(raw: string | undefined): readonly string[] {
  if (typeof raw !== "string" || raw.trim().length === 0) {
    return [];
  }
  return raw
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

async function sha256Prefixed(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  let hex = "";
  for (const byte of new Uint8Array(digest)) {
    hex += byte.toString(16).padStart(2, "0");
  }
  return `sha256:${hex}`;
}

async function matchesSubjectAllowlist(
  allowlist: readonly string[],
  sub: string,
  email: string,
): Promise<boolean> {
  if (allowlist.length === 0) {
    return false;
  }

  const candidateDigests = new Set<string>();
  if (sub.length > 0) {
    candidateDigests.add(await sha256Prefixed(sub));
  }
  if (email.length > 0) {
    candidateDigests.add(await sha256Prefixed(email.toLowerCase()));
  }

  const emailLower = email.toLowerCase();
  for (const rawEntry of allowlist) {
    const entry = rawEntry.trim();
    if (entry.length === 0) continue;
    const entryLower = entry.toLowerCase();
    if (entryLower.startsWith("sha256:")) {
      if (candidateDigests.has(entryLower)) {
        return true;
      }
    } else if (
      (sub.length > 0 && entry === sub) ||
      (email.length > 0 && entryLower === emailLower)
    ) {
      return true;
    }
  }
  return false;
}

function hasAuditorClaim(payload: Readonly<Record<string, unknown>>): boolean {
  if (typeof payload.role === "string" && payload.role.toLowerCase() === "auditor") {
    return true;
  }
  if (Array.isArray(payload.groups)) {
    for (const group of payload.groups) {
      if (typeof group === "string") {
        const lower = group.toLowerCase();
        if (lower === "auditor" || lower === "judge") {
          return true;
        }
      }
    }
  }
  return false;
}

async function resolvePrincipalRole(
  payload: Readonly<Record<string, unknown>>,
  sub: string,
  email: string,
  moderatorSubjectsRaw: string | undefined,
  auditorSubjectsRaw: string | undefined,
): Promise<OpsRole> {
  const auditorList = parseCsvList(auditorSubjectsRaw);
  const moderatorList = parseCsvList(moderatorSubjectsRaw);

  if (hasAuditorClaim(payload) || (await matchesSubjectAllowlist(auditorList, sub, email))) {
    return "auditor";
  }

  if (moderatorList.length > 0) {
    const allowedBySubject = await matchesSubjectAllowlist(moderatorList, sub, email);
    const allowedByClaim =
      typeof payload.role === "string" && payload.role.toLowerCase() === "moderator";
    return allowedBySubject || allowedByClaim ? "moderator" : "auditor";
  }

  return "moderator";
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
  const audiences = parseCsvList(input.audience);
  if (audiences.length === 0) {
    throw AppError.unauthorized("Cloudflare Access audience is not configured.");
  }

  const keyProvider = getKeyOverride ?? getRemoteJwks(input.jwksUrl);

  let payload: Readonly<Record<string, unknown>>;
  try {
    const verified = await jwtVerify(input.token, keyProvider, {
      issuer: input.issuer,
      audience: audiences.length === 1 ? (audiences[0] ?? "") : [...audiences],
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

  const role = await resolvePrincipalRole(
    payload,
    sub,
    email,
    input.moderatorSubjects,
    input.auditorSubjects,
  );

  const matchedAud =
    typeof payload.aud === "string"
      ? payload.aud
      : Array.isArray(payload.aud) && typeof payload.aud[0] === "string"
        ? payload.aud[0]
        : (audiences[0] ?? input.audience);

  return {
    moderatorId,
    role,
    issuer: input.issuer,
    audience: matchedAud,
  };
}

export function createAccessAuthMiddleware(
  options: AccessAuthOptions = {},
): MiddlewareHandler<OpsHonoContext> {
  return async (c, next) => {
    const audience = c.env.ACCESS_AUD?.trim() ?? "";
    if (parseCsvList(audience).length === 0) {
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
    const verifyInput: VerifyAccessJwtInput = {
      token,
      issuer,
      audience,
      jwksUrl,
      ...(c.env.MODERATOR_SUBJECTS !== undefined
        ? { moderatorSubjects: c.env.MODERATOR_SUBJECTS }
        : {}),
      ...(c.env.AUDITOR_SUBJECTS !== undefined ? { auditorSubjects: c.env.AUDITOR_SUBJECTS } : {}),
    };
    const principal =
      options.verifyAccessJwt !== undefined
        ? await options.verifyAccessJwt(verifyInput)
        : await verifyCloudflareAccessJwt(verifyInput, options.getKey);

    c.set("moderatorId", principal.moderatorId);
    c.set("role", principal.role);
    await next();
  };
}

export function requireModeratorRole(): MiddlewareHandler<OpsHonoContext> {
  return async (c, next) => {
    if (c.get("role") !== "moderator") {
      throw AppError.forbidden("Moderator role is required for write operations.");
    }
    await next();
  };
}
