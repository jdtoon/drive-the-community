import { WorkerEntrypoint } from "cloudflare:workers";
import { AppError, toErrorResponse } from "@final-third/errors";
import {
  type BroadcastAmeenArcInput,
  type BroadcastDuaArcInput,
  type GlobePresenceSnapshot,
  type GlobeRecentArc,
  type GlobeSnapshotInput,
  globeSnapshotInputSchema,
  type NightHubServiceRpc,
  REGION_SHARDS,
  type RegionShard,
} from "@final-third/rpc-types";
import { NightBandHub } from "./hub.js";
import {
  mergeRegionalSnapshots,
  parseShardFromUrl,
  resolveAmeenArc,
  resolveDuaArc,
} from "./validation.js";

export { NightBandHub };

export interface NightHubServiceDeps {
  readonly now?: () => Date;
}

function hubNameForShard(shard: RegionShard): string {
  return `hub-${shard}`;
}

export class NightHubService extends WorkerEntrypoint<Env> implements NightHubServiceRpc {
  private readonly now: () => Date;

  constructor(ctx: ExecutionContext, env: Env, deps: NightHubServiceDeps = {}) {
    super(ctx, env);
    this.now = deps.now ?? (() => new Date());
  }

  override async fetch(request: Request): Promise<Response> {
    const upgrade = request.headers.get("upgrade");
    if (upgrade === null || upgrade.toLowerCase() !== "websocket") {
      return toErrorResponse(AppError.validation("Expected Upgrade: websocket header."));
    }

    const url = new URL(request.url);
    const shardResult = parseShardFromUrl(url);
    if (!shardResult.ok) {
      return toErrorResponse(shardResult.error);
    }

    const stub = this.env.NIGHT_BAND_HUB.getByName(hubNameForShard(shardResult.value));
    return stub.fetch(request);
  }

  async broadcastDuaArc(input: BroadcastDuaArcInput): Promise<void> {
    const arc = resolveDuaArc(input);
    await this.fanOutArc(input.shard, arc);
  }

  async broadcastAmeenArc(input: BroadcastAmeenArcInput): Promise<void> {
    const arc = resolveAmeenArc(input);
    await this.fanOutArc(input.shard, arc);
  }

  async getGlobePresenceSnapshot(input?: GlobeSnapshotInput): Promise<GlobePresenceSnapshot> {
    const parsed = globeSnapshotInputSchema.safeParse(input ?? {});
    if (!parsed.success) {
      throw AppError.validation("Invalid getGlobePresenceSnapshot input.", {
        issues: parsed.error.issues.map((issue) => issue.message),
      });
    }

    const targetShard = parsed.data.shard;
    if (targetShard !== undefined) {
      const stub = this.env.NIGHT_BAND_HUB.getByName(hubNameForShard(targetShard));
      return stub.getRegionSnapshot();
    }

    const snapshots = await Promise.all(
      REGION_SHARDS.map((shard) =>
        this.env.NIGHT_BAND_HUB.getByName(hubNameForShard(shard)).getRegionSnapshot(),
      ),
    );
    return mergeRegionalSnapshots(snapshots, this.now().toISOString());
  }

  private async fanOutArc(originShard: RegionShard, arc: GlobeRecentArc): Promise<void> {
    const originStub = this.env.NIGHT_BAND_HUB.getByName(hubNameForShard(originShard));
    const peerShards = REGION_SHARDS.filter((shard) => shard !== originShard);

    await Promise.all([
      originStub.pushArc(arc),
      ...peerShards.map((shard) =>
        this.env.NIGHT_BAND_HUB.getByName(hubNameForShard(shard)).broadcastLiveArc(arc),
      ),
    ]);
  }
}

export default {
  fetch(): Response {
    return toErrorResponse(
      AppError.upstreamUnavailable("Direct HTTP access to internal night-hub-service is disabled."),
    );
  },
} satisfies ExportedHandler<Env>;
