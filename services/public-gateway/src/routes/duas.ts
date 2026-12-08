import { AppError, assertNever, fromShardRoutingError } from "@final-third/errors";
import {
  ameenRequestSchema,
  deleteDuaRequestSchema,
  flagRequestSchema,
  lookupReceiptsSchema,
  regionShardSchema,
  type SubmitDuaResponse,
  submitDuaRequestSchema,
} from "@final-third/rpc-types";
import {
  makeDuaId,
  type RegionShard,
  shardForLongitude,
  shardFromDuaId,
} from "@final-third/shard-router";
import { Hono } from "hono";
import type { PublicHonoContext } from "../cors.js";
import {
  computeSaltedIpKey,
  createRateLimitMiddleware,
  type PublicRateLimiter,
} from "../rate-limit.js";
import { sha256Hex } from "../receipt.js";
import {
  getDuaService,
  getGuardianService,
  getNightHubService,
  invokeRpc,
} from "../rpc-clients.js";
import { parseOptionalJson, validateJson } from "../validation.js";

const FORTY_EIGHT_HOURS_MS = 48 * 60 * 60 * 1000;

export interface DuaRouteDeps {
  readonly now: () => Date;
  readonly generateId: () => string;
  readonly generateReceiptToken: (shard: RegionShard) => string;
  readonly rateLimiter?: PublicRateLimiter;
}

export function createDuaRoutes(deps: DuaRouteDeps): Hono<PublicHonoContext> {
  const app = new Hono<PublicHonoContext>();
  const writeLimit = createRateLimitMiddleware("write", deps.rateLimiter);

  app.post("/api/duas", writeLimit, validateJson(submitDuaRequestSchema), async (c) => {
    const body = c.req.valid("json");
    const shard = body.lon !== undefined ? shardForLongitude(body.lon) : "emea";
    const nowDate = deps.now();
    const submittedAt = nowDate.toISOString();

    const guardian = getGuardianService(c.env);
    const decision = await invokeRpc("GUARDIAN_SERVICE", () =>
      guardian.evaluateSubmission({
        text: body.text,
        category: body.category,
        shard,
        submittedAt,
      }),
    );

    switch (decision.kind) {
      case "approved": {
        const duaId = makeDuaId(shard, deps.generateId());
        const receiptToken = deps.generateReceiptToken(shard);
        const receiptHash = await sha256Hex(receiptToken);
        const expiresAt = new Date(nowDate.getTime() + FORTY_EIGHT_HOURS_MS).toISOString();

        const duaService = getDuaService(c.env);
        const record = await invokeRpc("DUA_SERVICE", () =>
          duaService.submitApprovedDua({
            duaId,
            shard,
            category: body.category,
            text: decision.normalizedText,
            cityLabel: body.cityLabel,
            ...(body.cityId !== undefined ? { cityId: body.cityId } : {}),
            ...(body.lat !== undefined ? { lat: body.lat } : {}),
            ...(body.lon !== undefined ? { lon: body.lon } : {}),
            receiptHash,
            createdAt: submittedAt,
            expiresAt,
          }),
        );

        const nightHub = getNightHubService(c.env);
        await invokeRpc("NIGHT_HUB_SERVICE", () =>
          nightHub.broadcastDuaArc({
            duaId: record.duaId,
            shard: record.shard,
            category: body.category,
            originCityLabel: body.cityLabel,
            ...(body.lat !== undefined ? { originLat: body.lat } : {}),
            ...(body.lon !== undefined ? { originLon: body.lon } : {}),
            targetShard: record.shard,
            timestamp: submittedAt,
          }),
        );

        const response: SubmitDuaResponse = {
          status: "approved",
          duaId: record.duaId,
          shard: record.shard,
          receiptToken,
          expiresAt: record.expiresAt,
        };
        return c.json(response, 201);
      }

      case "flagged_review": {
        const duaId = makeDuaId(shard, deps.generateId());
        const receiptToken = deps.generateReceiptToken(shard);
        const receiptHash = await sha256Hex(receiptToken);
        const expiresAt = new Date(nowDate.getTime() + FORTY_EIGHT_HOURS_MS).toISOString();

        const duaService = getDuaService(c.env);
        const record = await invokeRpc("DUA_SERVICE", () =>
          duaService.submitHeldDua({
            duaId,
            shard,
            category: body.category,
            text: decision.normalizedText,
            cityLabel: body.cityLabel,
            ...(body.cityId !== undefined ? { cityId: body.cityId } : {}),
            ...(body.lat !== undefined ? { lat: body.lat } : {}),
            ...(body.lon !== undefined ? { lon: body.lon } : {}),
            receiptHash,
            createdAt: submittedAt,
            expiresAt,
            auditEventId: decision.auditEventId,
            reasonCode: decision.reasonCode,
          }),
        );

        const response: SubmitDuaResponse = {
          status: "flagged_review",
          duaId: record.duaId,
          shard: record.shard,
          receiptToken,
          message:
            "Your dua is held briefly for guardian review before entering the live Night Watch.",
        };
        return c.json(response, 202);
      }

      case "soft_rejected": {
        const response: SubmitDuaResponse = {
          status: "soft_rejected",
          reasonCode: decision.reasonCode,
          guidance: decision.guidance,
        };
        return c.json(response, 422);
      }

      case "crisis_intercept": {
        const response: SubmitDuaResponse = {
          status: "crisis_intercept",
          reasonCode: decision.reasonCode,
        };
        return c.json(response, 200);
      }

      default:
        return assertNever(decision);
    }
  });

  app.post("/api/duas/:id/ameen", writeLimit, async (c) => {
    const rawId = c.req.param("id");
    const shardResult = shardFromDuaId(rawId);
    if (!shardResult.ok) {
      throw fromShardRoutingError(shardResult.error);
    }
    const duaId = rawId as ReturnType<typeof makeDuaId>;
    const shard = shardResult.value;
    const body = await parseOptionalJson(c.req.raw, ameenRequestSchema);
    const createdAt = deps.now().toISOString();

    const sessionHeader = c.req.header("x-device-session")?.trim();
    const deviceSessionHash =
      sessionHeader !== undefined && sessionHeader.length > 0
        ? await sha256Hex(sessionHeader)
        : await computeSaltedIpKey(c.env, c.req.raw.headers);

    const duaService = getDuaService(c.env);
    const outcome = await invokeRpc("DUA_SERVICE", () =>
      duaService.recordAmeen({
        duaId,
        shard,
        deviceSessionHash,
        ...(body.watcherCityLabel !== undefined ? { watcherCityLabel: body.watcherCityLabel } : {}),
        ...(body.watcherLat !== undefined ? { watcherLat: body.watcherLat } : {}),
        ...(body.watcherLon !== undefined ? { watcherLon: body.watcherLon } : {}),
        createdAt,
      }),
    );

    if (!outcome.alreadyRecorded) {
      const nightHub = getNightHubService(c.env);
      await invokeRpc("NIGHT_HUB_SERVICE", () =>
        nightHub.broadcastAmeenArc({
          duaId: outcome.duaId,
          shard: outcome.shard,
          ...(body.watcherCityLabel !== undefined ? { fromCityLabel: body.watcherCityLabel } : {}),
          ...(body.watcherLat !== undefined ? { fromLat: body.watcherLat } : {}),
          ...(body.watcherLon !== undefined ? { fromLon: body.watcherLon } : {}),
          toCityLabel: outcome.duaCityLabel,
          ...(outcome.duaLat !== undefined ? { toLat: outcome.duaLat } : {}),
          ...(outcome.duaLon !== undefined ? { toLon: outcome.duaLon } : {}),
          timestamp: createdAt,
        }),
      );
    }

    return c.json(outcome, 200);
  });

  app.post("/api/duas/:id/flag", writeLimit, validateJson(flagRequestSchema), async (c) => {
    const rawId = c.req.param("id");
    const shardResult = shardFromDuaId(rawId);
    if (!shardResult.ok) {
      throw fromShardRoutingError(shardResult.error);
    }
    const duaId = rawId as ReturnType<typeof makeDuaId>;
    const shard = shardResult.value;
    const body = c.req.valid("json");
    const createdAt = deps.now().toISOString();
    const reporterSessionHash = await computeSaltedIpKey(c.env, c.req.raw.headers);

    const duaService = getDuaService(c.env);
    const outcome = await invokeRpc("DUA_SERVICE", () =>
      duaService.flagDua({
        duaId,
        shard,
        reason: body.reason,
        reporterSessionHash,
        createdAt,
      }),
    );
    return c.json(outcome, 200);
  });

  app.post("/api/my-duas/lookup", writeLimit, validateJson(lookupReceiptsSchema), async (c) => {
    const body = c.req.valid("json");
    const shardParam = c.req.query("shard");
    let shard: RegionShard | undefined;
    if (shardParam !== undefined && shardParam.trim().length > 0) {
      const parsedShard = regionShardSchema.safeParse(shardParam);
      if (!parsedShard.success) {
        throw AppError.shardRouting("Invalid shard query parameter.");
      }
      shard = parsedShard.data;
    }

    const duaService = getDuaService(c.env);
    const result = await invokeRpc("DUA_SERVICE", () =>
      duaService.getMyDuasByReceiptHashes({
        ...(shard !== undefined ? { shard } : {}),
        receiptHashes: body.receiptHashes,
      }),
    );
    return c.json(result, 200);
  });

  app.delete("/api/duas/:id", writeLimit, validateJson(deleteDuaRequestSchema), async (c) => {
    const rawId = c.req.param("id");
    const shardResult = shardFromDuaId(rawId);
    if (!shardResult.ok) {
      throw fromShardRoutingError(shardResult.error);
    }
    const duaId = rawId as ReturnType<typeof makeDuaId>;
    const shard = shardResult.value;
    const body = c.req.valid("json");

    const duaService = getDuaService(c.env);
    const outcome = await invokeRpc("DUA_SERVICE", () =>
      duaService.deleteByReceiptHash({
        duaId,
        shard,
        receiptHash: body.receiptHash,
      }),
    );
    return c.json(outcome, 200);
  });

  return app;
}
