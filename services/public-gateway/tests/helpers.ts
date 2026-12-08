import type {
  ContentServiceRpc,
  DuaServiceRpc,
  EvaluateSubmissionOutput,
  GuardianServiceRpc,
  NightHubServiceRpc,
} from "@final-third/rpc-types";
import { vi } from "vitest";
import type { PublicGatewayEnv } from "../src/env.js";

export const FIXED_NOW = new Date("2026-12-08T03:00:00.000Z");
export const ALLOWED_ORIGIN = "https://thuluth.pages.dev";
export const SAMPLE_SHA256 = "a".repeat(64);

export function createMockServices(options?: {
  evaluateOutput?: EvaluateSubmissionOutput;
  alreadyRecordedAmeen?: boolean;
}) {
  const evaluateOutput: EvaluateSubmissionOutput = options?.evaluateOutput ?? {
    kind: "approved",
    normalizedText: "Ya Allah grant ease and peace to our families.",
    reasonCode: "OK",
    ruleOrModelVersion: "adab-rules-v1.0.0",
  };

  const guardianService: GuardianServiceRpc = {
    evaluateSubmission: vi.fn(async () => evaluateOutput),
    listReviewQueue: vi.fn(async () => ({ items: [], nextCursor: null })),
    recordModDecision: vi.fn(async () => {
      throw new Error("unused");
    }),
    listAuditEvents: vi.fn(async () => ({ items: [], nextCursor: null })),
    getTelemetrySummary: vi.fn(async () => ({
      approved: 0,
      softRejected: 0,
      flaggedReview: 0,
      crisisIntercept: 0,
      modApprove: 0,
      modRemove: 0,
      modCrisisHold: 0,
      windowStartIso: "2026-12-07T03:00:00.000Z",
      windowEndIso: "2026-12-08T03:00:00.000Z",
    })),
    getRegionControls: vi.fn(async () => {
      throw new Error("unused");
    }),
    setRegionControl: vi.fn(async () => {
      throw new Error("unused");
    }),
  };

  const duaService: DuaServiceRpc = {
    submitApprovedDua: vi.fn(async (input) => ({
      duaId: input.duaId,
      shard: input.shard,
      status: "approved" as const,
      createdAt: input.createdAt,
      expiresAt: input.expiresAt,
    })),
    submitHeldDua: vi.fn(async (input) => ({
      duaId: input.duaId,
      shard: input.shard,
      status: "flagged_review" as const,
      createdAt: input.createdAt,
      expiresAt: input.expiresAt,
    })),
    listNightWatchFeed: vi.fn<DuaServiceRpc["listNightWatchFeed"]>(async (input) => ({
      items: [
        {
          duaId: "emea_01JABCDEF123456",
          shard: input.shard,
          category: "healing",
          text: "Ya Allah heal all who are unwell tonight.",
          cityLabel: "Johannesburg",
          createdAt: FIXED_NOW.toISOString(),
          expiresAt: "2026-12-10T03:00:00.000Z",
          ameenCount: 5,
        },
      ],
      nextCursor: null,
      shard: input.shard,
    })),
    recordAmeen: vi.fn(async (input) => ({
      duaId: input.duaId,
      shard: input.shard,
      ameenCount: 6,
      alreadyRecorded: options?.alreadyRecordedAmeen ?? false,
      duaCityLabel: "Johannesburg",
      duaLat: -26.2041,
      duaLon: 28.0473,
    })),
    getMyDuasByReceiptHashes: vi.fn<DuaServiceRpc["getMyDuasByReceiptHashes"]>(async () => ({
      items: [
        {
          duaId: "emea_01JABCDEF123456",
          shard: "emea",
          category: "healing",
          text: "Ya Allah heal all who are unwell tonight.",
          cityLabel: "Johannesburg",
          status: "approved",
          ameenCount: 5,
          citiesReached: 2,
          createdAt: FIXED_NOW.toISOString(),
          expiresAt: "2026-12-10T03:00:00.000Z",
        },
      ],
    })),
    deleteByReceiptHash: vi.fn(async (input) => ({
      deleted: true,
      duaId: input.duaId,
      shard: input.shard,
    })),
    flagDua: vi.fn(async (input) => ({
      flagged: true,
      duaId: input.duaId,
      shard: input.shard,
      flagCount: 1,
      autoHeld: false,
    })),
    resolveModerationItem: vi.fn(async () => {
      throw new Error("unused");
    }),
  };

  const nightHubFetch = vi.fn(
    async (_req: Request) =>
      new Response("ws-forwarded", {
        status: 200,
        headers: { "x-ws-forwarded": "true" },
      }),
  );

  const nightHubService: NightHubServiceRpc & { fetch: typeof nightHubFetch } = {
    broadcastDuaArc: vi.fn(async () => undefined),
    broadcastAmeenArc: vi.fn(async () => undefined),
    getGlobePresenceSnapshot: vi.fn<NightHubServiceRpc["getGlobePresenceSnapshot"]>(async () => ({
      totalLightsAwake: 42,
      activeCitiesCount: 7,
      beacons: [
        {
          cityLabel: "Makkah",
          shard: "emea",
          lat: 21.4225,
          lon: 39.8262,
          activeCount: 12,
        },
      ],
      recentArcsCount: 9,
      updatedAt: FIXED_NOW.toISOString(),
    })),
    fetch: nightHubFetch,
  };

  const contentService: ContentServiceRpc = {
    getQiyamPassages: vi.fn<ContentServiceRpc["getQiyamPassages"]>(async () => ({
      passages: [
        {
          id: "qiyam-1",
          kind: "quran",
          sourceLabel: "Al-Baqarah 2:186",
          arabicText: "وَإِذَا سَأَلَكَ عِبَادِي عَنِّي فَإِنِّي قَرِيبٌ",
          translation: "And when My servants ask you concerning Me — indeed I am near.",
          attribution: "Quran 2:186",
        },
      ],
      source: "bundled_fallback",
      fetchedAt: FIXED_NOW.toISOString(),
    })),
    getOptionalCharityCard: vi.fn(async () => null),
  };

  const env: PublicGatewayEnv = {
    ENVIRONMENT: "staging",
    SERVICE_NAME: "public-gateway",
    ALLOWED_ORIGINS: `${ALLOWED_ORIGIN}, http://localhost:5173`,
    RATE_LIMIT_SALT: "test-salt-value",
    DUA_SERVICE: duaService as unknown as Service,
    GUARDIAN_SERVICE: guardianService as unknown as Service,
    NIGHT_HUB_SERVICE: nightHubService as unknown as Service,
    CONTENT_SERVICE: contentService as unknown as Service,
  };

  return {
    env,
    guardianService,
    duaService,
    nightHubService,
    contentService,
  };
}
