import { AppError, tryParseAppError } from "@final-third/errors";
import type { DuaServiceRpc, GuardianServiceRpc } from "@final-third/rpc-types";
import type { OpsGatewayEnv } from "./env.js";

export function bindRpc<T extends object>(binding: Service | undefined, name: string): Service & T {
  if (binding === undefined || binding === null) {
    throw AppError.upstreamUnavailable(`Upstream service ${name} is not configured.`);
  }
  return binding as Service & T;
}

export async function invokeRpc<T>(serviceName: string, call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (err) {
    const parsed = tryParseAppError(err);
    if (parsed !== null) {
      throw parsed;
    }
    throw AppError.upstreamUnavailable(
      `Upstream service ${serviceName} is temporarily unavailable.`,
    );
  }
}

export function getDuaService(env: OpsGatewayEnv): Service & DuaServiceRpc {
  return bindRpc<DuaServiceRpc>(env.DUA_SERVICE, "DUA_SERVICE");
}

export function getGuardianService(env: OpsGatewayEnv): Service & GuardianServiceRpc {
  return bindRpc<GuardianServiceRpc>(env.GUARDIAN_SERVICE, "GUARDIAN_SERVICE");
}
