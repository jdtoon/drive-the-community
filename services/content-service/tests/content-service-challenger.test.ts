import { AppError } from "@final-third/errors";
import {
  type GetQiyamPassagesInput,
  optionalCharityCardSchema,
  qiyamPassageSchema,
  qiyamPassagesPayloadSchema,
} from "@final-third/rpc-types";
import { describe, expect, it, vi } from "vitest";
import {
  CHARITY_CAMPAIGNS_CACHE_KEY,
  CHARITY_CAMPAIGNS_TTL_MS,
  QIYAM_PASSAGES_CACHE_KEY,
  QIYAM_PASSAGES_TTL_MS,
} from "../src/cache/r2-cache.js";
import {
  CURATED_PROPHETIC_DUAS,
  CURATED_QIYAM_PASSAGES,
  CURATED_QURAN_PASSAGE_SPECS,
  CURATED_QURAN_PASSAGES,
  FALLBACK_CHARITY_CARD,
} from "../src/fallback/curated-qiyam.js";

vi.mock("cloudflare:workers", () => ({
  WorkerEntrypoint: class {
    protected readonly ctx: unknown;
    protected readonly env: unknown;

    constructor(ctx: unknown, env: unknown) {
      this.ctx = ctx;
      this.env = env;
    }
  },
}));

const FIXED_NOW = new Date("2026-12-08T03:00:00.000Z");

interface ChallengerR2Options {
  initialEntries?: Record<string, string>;
  throwOnTextKeys?: ReadonlySet<string>;
  throwOnPut?: boolean;
}

function createChallengerR2Bucket(options: ChallengerR2Options = {}) {
  const store = new Map<string, string>(Object.entries(options.initialEntries ?? {}));
  const getSpy = vi.fn(async (key: string) => {
    const raw = store.get(key);
    if (raw === undefined) {
      return null;
    }
    return {
      text: async () => {
        if (options.throwOnTextKeys?.has(key)) {
          throw new Error(`Simulated R2 body read error for ${key}`);
        }
        return raw;
      },
    };
  });
  const putSpy = vi.fn(async (key: string, value: string) => {
    if (options.throwOnPut) {
      throw new Error(`Simulated R2 put failure for ${key}`);
    }
    store.set(key, value);
  });

  return {
    bucket: {
      get: getSpy,
      put: putSpy,
    } as unknown as R2Bucket,
    store,
    getSpy,
    putSpy,
  };
}

function createQuranFetchWithOverrides(
  overrides: Partial<Record<number, () => Promise<Response> | Response>> = {},
) {
  return vi.fn<typeof fetch>(async (input) => {
    const url = new URL(typeof input === "string" ? input : input.toString());
    const chapterMatch = /\/verses\/by_chapter\/(\d+)$/.exec(url.pathname);
    if (!chapterMatch) {
      return new Response("Not Found", { status: 404 });
    }
    const surah = Number(chapterMatch[1]);
    const override = overrides[surah];
    if (override) {
      return await override();
    }

    const from = Number(url.searchParams.get("from") ?? "1");
    const to = Number(url.searchParams.get("to") ?? String(from));
    const verses = [];
    for (let ayah = from; ayah <= to; ayah += 1) {
      verses.push({
        verse_key: `${surah}:${ayah}`,
        text_uthmani: `نص ${surah}:${ayah}`,
        translations: [{ text: `Clean translation ${surah}:${ayah}.` }],
        audio: {
          url: `Alafasy/mp3/${String(surah).padStart(3, "0")}${String(ayah).padStart(3, "0")}.mp3`,
        },
      });
    }
    return new Response(JSON.stringify({ verses }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  });
}

describe("content-service Gate 2 adversarial boundary & failure probes", () => {
  it("degrades cleanly on truncated R2 JSON, object.text() errors, schema-invalid R2 objects, and expired R2 + AbortError", async () => {
    const { ContentService } = await import("../src/index.js");
    const logs: Array<Record<string, unknown>> = [];

    // 1a. Truncated JSON in BOTH R2 keys + upstream AbortError
    const truncatedR2 = createChallengerR2Bucket({
      initialEntries: {
        [QIYAM_PASSAGES_CACHE_KEY]: '{"cachedAt":1700000000000,"expiresAt":',
        [CHARITY_CAMPAIGNS_CACHE_KEY]: '{"cachedAt":1700000000000,"data":{"title":"incomplete',
      },
    });
    const abortFetch = vi.fn<typeof fetch>(async () => {
      throw new DOMException("The operation was aborted.", "AbortError");
    });

    const truncatedService = new ContentService(
      {} as ExecutionContext,
      { CONTENT_CACHE: truncatedR2.bucket } as Env,
      { now: () => FIXED_NOW, fetchFn: abortFetch, log: (entry) => logs.push(entry) },
    );

    const qiyamTruncated = await truncatedService.getQiyamPassages();
    expect(qiyamPassagesPayloadSchema.parse(qiyamTruncated)).toBeTruthy();
    expect(qiyamTruncated.source).toBe("bundled_fallback");
    expect(qiyamTruncated.passages).toHaveLength(18);

    const charityTruncated = await truncatedService.getOptionalCharityCard();
    expect(optionalCharityCardSchema.parse(charityTruncated)).toBeTruthy();
    expect(charityTruncated).toEqual(FALLBACK_CHARITY_CARD);

    // 1b. Schema-invalid R2 envelopes (empty data array / bad URL / negative cachedAt) + TimeoutError
    const invalidSchemaR2 = createChallengerR2Bucket({
      initialEntries: {
        [QIYAM_PASSAGES_CACHE_KEY]: JSON.stringify({
          cachedAt: FIXED_NOW.getTime(),
          expiresAt: FIXED_NOW.getTime() + QIYAM_PASSAGES_TTL_MS,
          data: [],
        }),
        [CHARITY_CAMPAIGNS_CACHE_KEY]: JSON.stringify({
          cachedAt: -10,
          expiresAt: FIXED_NOW.getTime() + CHARITY_CAMPAIGNS_TTL_MS,
          data: {
            title: "Bad",
            subtitle: "Sub",
            campaignName: "Name",
            url: "not-a-url",
            source: "launchgood",
          },
        }),
      },
    });
    const timeoutFetch = vi.fn<typeof fetch>(async () => {
      throw new DOMException("The operation timed out.", "TimeoutError");
    });
    const invalidSchemaService = new ContentService(
      {} as ExecutionContext,
      { CONTENT_CACHE: invalidSchemaR2.bucket } as Env,
      { now: () => FIXED_NOW, fetchFn: timeoutFetch, log: (entry) => logs.push(entry) },
    );

    const qiyamInvalidR2 = await invalidSchemaService.getQiyamPassages();
    expect(qiyamPassagesPayloadSchema.parse(qiyamInvalidR2)).toBeTruthy();
    expect(qiyamInvalidR2.source).toBe("bundled_fallback");

    const charityInvalidR2 = await invalidSchemaService.getOptionalCharityCard();
    expect(optionalCharityCardSchema.parse(charityInvalidR2)).toBeTruthy();
    expect(charityInvalidR2).toEqual(FALLBACK_CHARITY_CARD);

    // 1c. R2 object.text() rejection + missing bucket resilience
    const textErrorR2 = createChallengerR2Bucket({
      initialEntries: {
        [QIYAM_PASSAGES_CACHE_KEY]: "ignored",
        [CHARITY_CAMPAIGNS_CACHE_KEY]: "ignored",
      },
      throwOnTextKeys: new Set([QIYAM_PASSAGES_CACHE_KEY, CHARITY_CAMPAIGNS_CACHE_KEY]),
    });
    const textErrorService = new ContentService(
      {} as ExecutionContext,
      { CONTENT_CACHE: textErrorR2.bucket } as Env,
      { now: () => FIXED_NOW, fetchFn: abortFetch, log: (entry) => logs.push(entry) },
    );
    expect((await textErrorService.getQiyamPassages()).source).toBe("bundled_fallback");
    expect(await textErrorService.getOptionalCharityCard()).toEqual(FALLBACK_CHARITY_CARD);

    const undefinedBucketService = new ContentService({} as ExecutionContext, {} as Env, {
      now: () => FIXED_NOW,
      fetchFn: abortFetch,
      log: (entry) => logs.push(entry),
    });
    expect((await undefinedBucketService.getQiyamPassages()).source).toBe("bundled_fallback");
    expect(await undefinedBucketService.getOptionalCharityCard()).toEqual(FALLBACK_CHARITY_CARD);

    // 1d. Expired R2 object (exact expiresAt === now boundary) + upstream AbortError -> stale R2 hit
    const staleCard = {
      title: "Seal the night with hidden charity",
      subtitle: "Stale cached campaign",
      campaignName: "Cached Ramadan Aid",
      url: "https://www.launchgood.com/campaign/cached-ramadan-aid",
      source: "launchgood" as const,
    };
    const expiredBoundaryR2 = createChallengerR2Bucket({
      initialEntries: {
        [QIYAM_PASSAGES_CACHE_KEY]: JSON.stringify({
          cachedAt: FIXED_NOW.getTime() - QIYAM_PASSAGES_TTL_MS,
          expiresAt: FIXED_NOW.getTime(),
          data: CURATED_QIYAM_PASSAGES,
        }),
        [CHARITY_CAMPAIGNS_CACHE_KEY]: JSON.stringify({
          cachedAt: FIXED_NOW.getTime() - CHARITY_CAMPAIGNS_TTL_MS,
          expiresAt: FIXED_NOW.getTime(),
          data: staleCard,
        }),
      },
    });
    const expiredService = new ContentService(
      {} as ExecutionContext,
      { CONTENT_CACHE: expiredBoundaryR2.bucket } as Env,
      { now: () => FIXED_NOW, fetchFn: abortFetch, log: (entry) => logs.push(entry) },
    );

    const staleQiyam = await expiredService.getQiyamPassages();
    expect(qiyamPassagesPayloadSchema.parse(staleQiyam)).toBeTruthy();
    expect(staleQiyam.source).toBe("r2_cache");
    expect(staleQiyam.passages).toHaveLength(18);

    const staleCharity = await expiredService.getOptionalCharityCard();
    expect(optionalCharityCardSchema.parse(staleCharity)).toBeTruthy();
    expect(staleCharity).toEqual(staleCard);
    expect(logs.length).toBeGreaterThan(0);
  });

  it("handles partial 1-of-10 Quran Foundation 500 failure and strips HTML/XSS tags without broken output", async () => {
    const { ContentService } = await import("../src/index.js");

    // 2a. 1 of 10 verses (surah 17) returns HTTP 500 while 9 succeed -> zero partial output, clean bundled_fallback
    const partialFailFetch = createQuranFetchWithOverrides({
      17: () => new Response("Upstream 500", { status: 500 }),
    });
    const partialFailService = new ContentService(
      {} as ExecutionContext,
      { CONTENT_CACHE: createChallengerR2Bucket().bucket } as Env,
      { now: () => FIXED_NOW, fetchFn: partialFailFetch, log: () => undefined },
    );

    const partialResult = await partialFailService.getQiyamPassages({ tab: "quran" });
    expect(qiyamPassagesPayloadSchema.parse(partialResult)).toBeTruthy();
    expect(partialResult.source).toBe("bundled_fallback");
    expect(partialResult.passages).toHaveLength(CURATED_QURAN_PASSAGE_SPECS.length);
    expect(partialFailFetch).toHaveBeenCalledTimes(CURATED_QURAN_PASSAGE_SPECS.length);

    // 2b. Upstream returns XSS <script>, <img>, <sup> tags in translation -> HTML tags stripped cleanly
    const xssFetch = createQuranFetchWithOverrides({
      2: () =>
        new Response(
          JSON.stringify({
            verses: [
              {
                verse_key: "2:186",
                text_uthmani: "وَإِذَا سَأَلَكَ عِبَادِي عَنِّي",
                translations: [
                  {
                    text: 'Indeed <script>alert("xss")</script> I am near<img src=x onerror=alert(1)><sup foot_note="42">42</sup>.',
                  },
                ],
                audio: { url: "//verses.quran.com/Alafasy/mp3/002186.mp3" },
              },
            ],
          }),
          { status: 200 },
        ),
    });
    const xssService = new ContentService(
      {} as ExecutionContext,
      { CONTENT_CACHE: createChallengerR2Bucket().bucket } as Env,
      { now: () => FIXED_NOW, fetchFn: xssFetch, log: () => undefined },
    );

    const xssPayload = await xssService.getQiyamPassages({ tab: "quran" });
    expect(qiyamPassagesPayloadSchema.parse(xssPayload)).toBeTruthy();
    expect(xssPayload.source).toBe("live");
    const baqarah = xssPayload.passages.find((p) => p.id === "quran-2-186");
    expect(baqarah).toBeDefined();
    expect(baqarah?.translation).not.toMatch(/<[^>]+>/);
    expect(baqarah?.translation).not.toContain("<script");
    expect(baqarah?.translation).not.toContain("<img");
    expect(baqarah?.translation).not.toContain("42");
    expect(baqarah?.audioUrl).toBe("https://verses.quran.com/Alafasy/mp3/002186.mp3");

    // 2c. Translation consisting solely of HTML tags strips to empty -> treated as error -> clean fallback
    const emptyAfterStripFetch = createQuranFetchWithOverrides({
      39: () =>
        new Response(
          JSON.stringify({
            verses: [
              {
                verse_key: "39:9",
                text_uthmani: "أَمَّنْ هُوَ قَانِتٌ",
                translations: [{ text: '<sup foot_note="1">1</sup><br/>' }],
                audio: { url: "not a valid url" },
              },
            ],
          }),
          { status: 200 },
        ),
    });
    const emptyStripService = new ContentService(
      {} as ExecutionContext,
      { CONTENT_CACHE: createChallengerR2Bucket().bucket } as Env,
      { now: () => FIXED_NOW, fetchFn: emptyAfterStripFetch, log: () => undefined },
    );
    const emptyStripResult = await emptyStripService.getQiyamPassages();
    expect(qiyamPassagesPayloadSchema.parse(emptyStripResult)).toBeTruthy();
    expect(emptyStripResult.source).toBe("bundled_fallback");
    expect(emptyStripResult.passages).toHaveLength(18);
  });

  it("rejects javascript:, data:, http:, and off-domain LaunchGood URLs while skipping to valid second campaign", async () => {
    const { ContentService } = await import("../src/index.js");
    const unsafeUrls = [
      "javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "http://www.launchgood.com/campaign/insecure",
      "https://launchgood.com.evil.com/campaign/phish",
      "https://evil.example/steal",
    ];

    for (const unsafeUrl of unsafeUrls) {
      const fetchUnsafeOnly = vi.fn<typeof fetch>(async () => {
        return new Response(
          JSON.stringify({
            data: [{ name: "Unsafe Campaign", url: unsafeUrl }],
          }),
          { status: 200 },
        );
      });
      const service = new ContentService(
        {} as ExecutionContext,
        { CONTENT_CACHE: createChallengerR2Bucket().bucket } as Env,
        { now: () => FIXED_NOW, fetchFn: fetchUnsafeOnly, log: () => undefined },
      );

      const card = await service.getOptionalCharityCard();
      expect(optionalCharityCardSchema.parse(card)).toBeTruthy();
      expect(card).toEqual(FALLBACK_CHARITY_CARD);
    }

    // First campaign has javascript: URL, second campaign is valid relative/slug -> picks second safely
    const mixedCampaignsFetch = vi.fn<typeof fetch>(async () => {
      return new Response(
        JSON.stringify([
          { title: "Bad First", url: "javascript:alert(document.cookie)" },
          {
            title: "Clean Water Wells",
            summary: "Support rural wells.",
            url: "/campaign/clean-water-wells",
          },
        ]),
        { status: 200 },
      );
    });
    const mixedService = new ContentService(
      {} as ExecutionContext,
      { CONTENT_CACHE: createChallengerR2Bucket().bucket } as Env,
      { now: () => FIXED_NOW, fetchFn: mixedCampaignsFetch, log: () => undefined },
    );
    const mixedCard = await mixedService.getOptionalCharityCard();
    expect(optionalCharityCardSchema.parse(mixedCard)).toBeTruthy();
    expect(mixedCard).toEqual({
      title: "Seal the night with hidden charity",
      subtitle: "Support rural wells.",
      campaignName: "Clean Water Wells",
      url: "https://www.launchgood.com/campaign/clean-water-wells",
      source: "launchgood",
    });
  });

  it("survives concurrent getQiyamPassages + getOptionalCharityCard under R2 put() rejection and enforces tab/limit boundaries", async () => {
    const { ContentService } = await import("../src/index.js");
    const putFailR2 = createChallengerR2Bucket({ throwOnPut: true });
    const logs: Array<Record<string, unknown>> = [];

    const routedLiveFetch = vi.fn<typeof fetch>(async (input) => {
      const url = new URL(typeof input === "string" ? input : input.toString());
      if (url.hostname === "www.launchgood.com") {
        return new Response(
          JSON.stringify({
            campaigns: [{ title: "Night Relief", slug: "night-relief", tagline: "Help families." }],
          }),
          { status: 200 },
        );
      }
      const chapterMatch = /\/verses\/by_chapter\/(\d+)$/.exec(url.pathname);
      const surah = Number(chapterMatch?.[1] ?? "1");
      const from = Number(url.searchParams.get("from") ?? "1");
      const to = Number(url.searchParams.get("to") ?? String(from));
      const verses = [];
      for (let ayah = from; ayah <= to; ayah += 1) {
        verses.push({
          verse_key: `${surah}:${ayah}`,
          text_uthmani: `نص ${surah}:${ayah}`,
          translations: [{ text: `Verse ${surah}:${ayah}` }],
        });
      }
      return new Response(JSON.stringify({ verses }), { status: 200 });
    });

    const service = new ContentService(
      {} as ExecutionContext,
      { CONTENT_CACHE: putFailR2.bucket } as Env,
      { now: () => FIXED_NOW, fetchFn: routedLiveFetch, log: (entry) => logs.push(entry) },
    );

    const [pAll, pLimit1, pLimit30, pDuas, card1, card2] = await Promise.all([
      service.getQiyamPassages(),
      service.getQiyamPassages({ tab: "quran", limit: 1 }),
      service.getQiyamPassages({ limit: 30 }),
      service.getQiyamPassages({ tab: "prophetic_duas", limit: 30 }),
      service.getOptionalCharityCard(),
      service.getOptionalCharityCard(),
    ]);

    for (const payload of [pAll, pLimit1, pLimit30, pDuas]) {
      expect(qiyamPassagesPayloadSchema.parse(payload)).toBeTruthy();
      expect(payload.source).toBe("live");
    }
    expect(pAll.passages).toHaveLength(18);
    expect(pLimit1.passages).toHaveLength(1);
    expect(pLimit1.passages[0]?.kind).toBe("quran");
    expect(pLimit30.passages).toHaveLength(18);
    expect(pDuas.passages).toHaveLength(8);
    expect(pDuas.passages.every((p) => p.kind === "prophetic_dua")).toBe(true);

    expect(optionalCharityCardSchema.parse(card1)).toBeTruthy();
    expect(optionalCharityCardSchema.parse(card2)).toBeTruthy();
    expect(card1?.source).toBe("launchgood");
    expect(card2?.source).toBe("launchgood");
    expect(putFailR2.putSpy).toHaveBeenCalled();
    expect(logs.some((entry) => entry.event === "r2_cache_write_error")).toBe(true);

    // Boundary validation errors -> AppError.validation (code: VALIDATION_ERROR)
    const invalidInputs: Array<unknown> = [
      { tab: "invalid_tab" },
      { limit: 0 },
      { limit: 31 },
      { limit: -5 },
      { limit: 2.5 },
    ];

    for (const badInput of invalidInputs) {
      await expect(service.getQiyamPassages(badInput as GetQiyamPassagesInput)).rejects.toSatisfy(
        (error: unknown) => {
          return (
            error instanceof AppError && error.code === "VALIDATION_ERROR" && error.status === 400
          );
        },
      );
    }
  });

  it("validates every bundled curated passage and fallback charity card against @final-third/rpc-types schemas", () => {
    for (const passage of [
      ...CURATED_QURAN_PASSAGES,
      ...CURATED_PROPHETIC_DUAS,
      ...CURATED_QIYAM_PASSAGES,
    ]) {
      expect(() => qiyamPassageSchema.parse(passage)).not.toThrow();
    }

    const bundledPayload = {
      passages: [...CURATED_QIYAM_PASSAGES],
      source: "bundled_fallback" as const,
      fetchedAt: FIXED_NOW.toISOString(),
    };
    expect(() => qiyamPassagesPayloadSchema.parse(bundledPayload)).not.toThrow();
    expect(() => optionalCharityCardSchema.parse(FALLBACK_CHARITY_CARD)).not.toThrow();
  });
});
