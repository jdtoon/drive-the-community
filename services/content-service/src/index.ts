import { WorkerEntrypoint } from "cloudflare:workers";
import { AppError, toErrorResponse } from "@final-third/errors";
import {
  type ContentServiceRpc,
  type GetQiyamPassagesInput,
  getQiyamPassagesInputSchema,
  type OptionalCharityCard,
  optionalCharityCardSchema,
  type QiyamPassage,
  type QiyamPassagesPayload,
  qiyamPassageSchema,
} from "@final-third/rpc-types";
import { z } from "zod";
import { fetchLaunchGoodCampaignCard } from "./adapters/launchgood.js";
import { fetchCuratedQuranPassages } from "./adapters/quran-foundation.js";
import {
  CHARITY_CAMPAIGNS_CACHE_KEY,
  CHARITY_CAMPAIGNS_TTL_MS,
  QIYAM_PASSAGES_CACHE_KEY,
  QIYAM_PASSAGES_TTL_MS,
  readCachedEntry,
  type StructuredLogger,
  writeCachedEntry,
} from "./cache/r2-cache.js";
import {
  CURATED_PROPHETIC_DUAS,
  CURATED_QIYAM_PASSAGES,
  FALLBACK_CHARITY_CARD,
} from "./fallback/curated-qiyam.js";

export interface ContentServiceDeps {
  readonly now?: () => Date;
  readonly fetchFn?: typeof fetch;
  readonly log?: StructuredLogger;
}

const cachedPassageListSchema = z.array(qiyamPassageSchema).min(1);

function defaultStructuredLog(entry: Record<string, unknown>): void {
  console.log(JSON.stringify({ service: "content-service", ...entry }));
}

function filterPassages(
  passages: readonly QiyamPassage[],
  input: GetQiyamPassagesInput,
): QiyamPassage[] {
  let filtered: readonly QiyamPassage[];
  if (input.tab === "quran") {
    filtered = passages.filter((passage) => passage.kind === "quran");
  } else if (input.tab === "prophetic_duas") {
    filtered = passages.filter((passage) => passage.kind === "prophetic_dua");
  } else {
    filtered = passages;
  }

  const sliced = input.limit !== undefined ? filtered.slice(0, input.limit) : filtered;
  return [...sliced];
}

export class ContentService extends WorkerEntrypoint<Env> implements ContentServiceRpc {
  private readonly now: () => Date;
  private readonly fetchFn: typeof fetch;
  private readonly log: StructuredLogger;

  constructor(ctx: ExecutionContext, env: Env, deps: ContentServiceDeps = {}) {
    super(ctx, env);
    this.now = deps.now ?? (() => new Date());
    this.fetchFn = deps.fetchFn ?? ((input, init) => fetch(input, init));
    this.log = deps.log ?? defaultStructuredLog;
  }

  async getQiyamPassages(input?: GetQiyamPassagesInput): Promise<QiyamPassagesPayload> {
    const parsed = getQiyamPassagesInputSchema.safeParse(input ?? {});
    if (!parsed.success) {
      throw AppError.validation("Invalid getQiyamPassages input.", {
        issues: parsed.error.issues.map((issue) => issue.message),
      });
    }

    const cached = await readCachedEntry(
      this.env.CONTENT_CACHE,
      QIYAM_PASSAGES_CACHE_KEY,
      cachedPassageListSchema,
      this.now,
      this.log,
    );

    if (cached.status === "fresh") {
      return {
        passages: filterPassages(cached.data, parsed.data),
        source: "r2_cache",
        fetchedAt: this.now().toISOString(),
      };
    }

    const liveResult = await fetchCuratedQuranPassages(this.fetchFn);
    if (liveResult.ok) {
      const combined: QiyamPassage[] = [...liveResult.value, ...CURATED_PROPHETIC_DUAS];
      await writeCachedEntry(
        this.env.CONTENT_CACHE,
        QIYAM_PASSAGES_CACHE_KEY,
        combined,
        QIYAM_PASSAGES_TTL_MS,
        this.now,
        this.log,
      );

      return {
        passages: filterPassages(combined, parsed.data),
        source: "live",
        fetchedAt: this.now().toISOString(),
      };
    }

    this.log({
      event: "qiyam_upstream_fallback",
      reason: liveResult.error,
      usedStaleCache: cached.status === "stale",
    });

    if (cached.status === "stale") {
      return {
        passages: filterPassages(cached.data, parsed.data),
        source: "r2_cache",
        fetchedAt: this.now().toISOString(),
      };
    }

    return {
      passages: filterPassages(CURATED_QIYAM_PASSAGES, parsed.data),
      source: "bundled_fallback",
      fetchedAt: this.now().toISOString(),
    };
  }

  async getOptionalCharityCard(): Promise<OptionalCharityCard | null> {
    const cached = await readCachedEntry(
      this.env.CONTENT_CACHE,
      CHARITY_CAMPAIGNS_CACHE_KEY,
      optionalCharityCardSchema,
      this.now,
      this.log,
    );

    if (cached.status === "fresh") {
      return cached.data;
    }

    const liveResult = await fetchLaunchGoodCampaignCard(this.fetchFn);
    if (liveResult.ok) {
      await writeCachedEntry(
        this.env.CONTENT_CACHE,
        CHARITY_CAMPAIGNS_CACHE_KEY,
        liveResult.value,
        CHARITY_CAMPAIGNS_TTL_MS,
        this.now,
        this.log,
      );
      return liveResult.value;
    }

    this.log({
      event: "charity_upstream_fallback",
      reason: liveResult.error,
      usedStaleCache: cached.status === "stale",
    });

    if (cached.status === "stale") {
      return cached.data;
    }

    return FALLBACK_CHARITY_CARD;
  }
}

export default {
  fetch(): Response {
    return toErrorResponse(
      AppError.upstreamUnavailable("Direct HTTP access to internal content-service is disabled."),
    );
  },
} satisfies ExportedHandler<Env>;
