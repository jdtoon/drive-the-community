import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { optionalCharityCardSchema, qiyamPassagesPayloadSchema } from "@final-third/rpc-types";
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

interface MockR2Options {
  initialEntries?: Record<string, string>;
  throwOnGet?: boolean;
  throwOnPut?: boolean;
}

function createMockR2Bucket(options: MockR2Options = {}) {
  const store = new Map<string, string>(Object.entries(options.initialEntries ?? {}));
  const getSpy = vi.fn(async (key: string) => {
    if (options.throwOnGet) {
      throw new Error("Simulated R2 get failure");
    }
    const raw = store.get(key);
    if (raw === undefined) {
      return null;
    }
    return {
      text: async () => raw,
    };
  });
  const putSpy = vi.fn(async (key: string, value: string) => {
    if (options.throwOnPut) {
      throw new Error("Simulated R2 put failure");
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

function createQuranLiveFetchMock() {
  return vi.fn<typeof fetch>(async (input) => {
    const url = new URL(typeof input === "string" ? input : input.toString());
    const chapterMatch = /\/verses\/by_chapter\/(\d+)$/.exec(url.pathname);
    if (!chapterMatch) {
      return new Response("Not Found", { status: 404 });
    }
    const surah = Number(chapterMatch[1]);
    const from = Number(url.searchParams.get("from") ?? "1");
    const to = Number(url.searchParams.get("to") ?? String(from));
    const verses = [];
    for (let ayah = from; ayah <= to; ayah += 1) {
      const paddedSurah = String(surah).padStart(3, "0");
      const paddedAyah = String(ayah).padStart(3, "0");
      verses.push({
        verse_key: `${surah}:${ayah}`,
        text_uthmani: `نص قرآني ${surah}:${ayah}`,
        translations: [
          {
            text: `Live translation for ${surah}:${ayah}<sup foot_note="1">1</sup>.`,
          },
        ],
        audio: {
          url: `Alafasy/mp3/${paddedSurah}${paddedAyah}.mp3`,
        },
      });
    }
    return new Response(JSON.stringify({ verses }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  });
}

function collectTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    const stats = statSync(fullPath);
    if (stats.isDirectory()) {
      results.push(...collectTsFiles(fullPath));
    } else if (entry.endsWith(".ts")) {
      results.push(fullPath);
    }
  }
  return results;
}

describe("content-service Qiyam passages, LaunchGood charity & R2 caching", () => {
  it("fails closed with 503 UPSTREAM_UNAVAILABLE on direct HTTP fetch()", async () => {
    const { default: worker } = await import("../src/index.js");
    const response = worker.fetch();

    expect(response.status).toBe(503);
    expect(response.headers.get("content-type")).toContain("application/json");
    const body = (await response.json()) as { code: string; error: string };
    expect(body.code).toBe("UPSTREAM_UNAVAILABLE");
    expect(body.error.length).toBeGreaterThan(0);
  });

  it("returns fresh R2 cache hit without calling upstream fetch", async () => {
    const { ContentService } = await import("../src/index.js");
    const cachedMs = FIXED_NOW.getTime() - 1000;
    const mockR2 = createMockR2Bucket({
      initialEntries: {
        [QIYAM_PASSAGES_CACHE_KEY]: JSON.stringify({
          cachedAt: cachedMs,
          expiresAt: cachedMs + QIYAM_PASSAGES_TTL_MS,
          data: CURATED_QIYAM_PASSAGES,
        }),
      },
    });
    const fetchMock = vi.fn<typeof fetch>();
    const service = new ContentService(
      {} as ExecutionContext,
      { CONTENT_CACHE: mockR2.bucket } as Env,
      { now: () => FIXED_NOW, fetchFn: fetchMock, log: () => undefined },
    );

    const payload = await service.getQiyamPassages();
    expect(qiyamPassagesPayloadSchema.parse(payload)).toBeTruthy();
    expect(payload.source).toBe("r2_cache");
    expect(payload.fetchedAt).toBe(FIXED_NOW.toISOString());
    expect(payload.passages).toHaveLength(18);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fetches live Quran Foundation on R2 miss, strips HTML, writes R2 with 24h TTL", async () => {
    const { ContentService } = await import("../src/index.js");
    const mockR2 = createMockR2Bucket();
    const fetchMock = createQuranLiveFetchMock();
    const service = new ContentService(
      {} as ExecutionContext,
      { CONTENT_CACHE: mockR2.bucket } as Env,
      { now: () => FIXED_NOW, fetchFn: fetchMock, log: () => undefined },
    );

    const payload = await service.getQiyamPassages({ tab: "quran" });
    expect(payload.source).toBe("live");
    expect(payload.passages).toHaveLength(CURATED_QURAN_PASSAGE_SPECS.length);
    expect(fetchMock).toHaveBeenCalledTimes(CURATED_QURAN_PASSAGE_SPECS.length);

    const baqarah = payload.passages.find((p) => p.id === "quran-2-186");
    expect(baqarah).toMatchObject({
      kind: "quran",
      arabicText: "نص قرآني 2:186",
      translation: "Live translation for 2:186.",
      audioUrl: "https://verses.quran.com/Alafasy/mp3/002186.mp3",
    });

    expect(mockR2.putSpy).toHaveBeenCalledTimes(1);
    const storedRaw = mockR2.store.get(QIYAM_PASSAGES_CACHE_KEY);
    expect(storedRaw).toBeDefined();
    const storedEnvelope = JSON.parse(storedRaw ?? "{}") as {
      cachedAt: number;
      expiresAt: number;
      data: unknown[];
    };
    expect(storedEnvelope.cachedAt).toBe(FIXED_NOW.getTime());
    expect(storedEnvelope.expiresAt).toBe(FIXED_NOW.getTime() + QIYAM_PASSAGES_TTL_MS);
    expect(storedEnvelope.data).toHaveLength(18);
  });

  it("falls back to stale R2 cache when upstream returns HTTP 500 or times out", async () => {
    const { ContentService } = await import("../src/index.js");
    const staleCachedAt = FIXED_NOW.getTime() - QIYAM_PASSAGES_TTL_MS - 5000;
    const mockR2 = createMockR2Bucket({
      initialEntries: {
        [QIYAM_PASSAGES_CACHE_KEY]: JSON.stringify({
          cachedAt: staleCachedAt,
          expiresAt: staleCachedAt + QIYAM_PASSAGES_TTL_MS,
          data: CURATED_QIYAM_PASSAGES,
        }),
      },
    });
    const fetch500 = vi.fn<typeof fetch>(async () => new Response("Error", { status: 500 }));
    const service500 = new ContentService(
      {} as ExecutionContext,
      { CONTENT_CACHE: mockR2.bucket } as Env,
      { now: () => FIXED_NOW, fetchFn: fetch500, log: () => undefined },
    );

    const staleOn500 = await service500.getQiyamPassages();
    expect(staleOn500.source).toBe("r2_cache");
    expect(staleOn500.passages).toHaveLength(18);

    const fetchTimeout = vi.fn<typeof fetch>(async (_input, init) => {
      expect(init?.signal).toBeInstanceOf(AbortSignal);
      throw new DOMException("The operation timed out.", "TimeoutError");
    });
    const serviceTimeout = new ContentService(
      {} as ExecutionContext,
      { CONTENT_CACHE: mockR2.bucket } as Env,
      { now: () => FIXED_NOW, fetchFn: fetchTimeout, log: () => undefined },
    );

    const staleOnTimeout = await serviceTimeout.getQiyamPassages();
    expect(staleOnTimeout.source).toBe("r2_cache");
    expect(staleOnTimeout.passages).toHaveLength(18);
  });

  it("falls back to bundled curated passages when R2 misses/fails and upstream fails", async () => {
    const { ContentService } = await import("../src/index.js");
    const emptyR2 = createMockR2Bucket();
    const fetchFail = vi.fn<typeof fetch>(async () => new Response("Down", { status: 503 }));
    const service = new ContentService(
      {} as ExecutionContext,
      { CONTENT_CACHE: emptyR2.bucket } as Env,
      { now: () => FIXED_NOW, fetchFn: fetchFail, log: () => undefined },
    );

    const fallback = await service.getQiyamPassages();
    expect(fallback.source).toBe("bundled_fallback");
    expect(fallback.passages).toHaveLength(18);
    expect(fallback.passages.filter((p) => p.kind === "quran")).toHaveLength(10);
    expect(fallback.passages.filter((p) => p.kind === "prophetic_dua")).toHaveLength(8);
    expect(CURATED_QURAN_PASSAGES).toHaveLength(10);
    expect(CURATED_PROPHETIC_DUAS).toHaveLength(8);
  });

  it("handles R2 get()/put() exceptions and corrupted R2 JSON without throwing", async () => {
    const { ContentService } = await import("../src/index.js");

    // Corrupted JSON in R2 + upstream failure -> bundled fallback
    const corruptR2 = createMockR2Bucket({
      initialEntries: {
        [QIYAM_PASSAGES_CACHE_KEY]: "{not-valid-json",
      },
    });
    const failingFetch = vi.fn<typeof fetch>(async () => {
      throw new Error("Network failure");
    });
    const corruptService = new ContentService(
      {} as ExecutionContext,
      { CONTENT_CACHE: corruptR2.bucket } as Env,
      { now: () => FIXED_NOW, fetchFn: failingFetch, log: () => undefined },
    );
    const corruptResult = await corruptService.getQiyamPassages();
    expect(corruptResult.source).toBe("bundled_fallback");
    expect(corruptResult.passages).toHaveLength(18);

    // R2 get() & put() throw + live upstream succeeds -> still returns live without failing
    const throwingR2 = createMockR2Bucket({ throwOnGet: true, throwOnPut: true });
    const liveFetch = createQuranLiveFetchMock();
    const throwingService = new ContentService(
      {} as ExecutionContext,
      { CONTENT_CACHE: throwingR2.bucket } as Env,
      { now: () => FIXED_NOW, fetchFn: liveFetch, log: () => undefined },
    );
    const liveResult = await throwingService.getQiyamPassages();
    expect(liveResult.source).toBe("live");
    expect(liveResult.passages).toHaveLength(18);
  });

  it("applies tab and limit filtering accurately and validates invalid inputs", async () => {
    const { ContentService } = await import("../src/index.js");
    const mockR2 = createMockR2Bucket();
    const failFetch = vi.fn<typeof fetch>(async () => new Response("Down", { status: 500 }));
    const service = new ContentService(
      {} as ExecutionContext,
      { CONTENT_CACHE: mockR2.bucket } as Env,
      { now: () => FIXED_NOW, fetchFn: failFetch, log: () => undefined },
    );

    const quranOnly = await service.getQiyamPassages({ tab: "quran", limit: 4 });
    expect(quranOnly.passages).toHaveLength(4);
    expect(quranOnly.passages.every((p) => p.kind === "quran")).toBe(true);

    const duasOnly = await service.getQiyamPassages({ tab: "prophetic_duas", limit: 3 });
    expect(duasOnly.passages).toHaveLength(3);
    expect(duasOnly.passages.every((p) => p.kind === "prophetic_dua")).toBe(true);
    expect(duasOnly.passages.every((p) => typeof p.transliteration === "string")).toBe(true);

    await expect(service.getQiyamPassages({ limit: 0 })).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
  });

  it("handles LaunchGood live fetch, 1h R2 cache, unsafe URL rejection, and fallback card", async () => {
    const { ContentService } = await import("../src/index.js");
    const mockR2 = createMockR2Bucket();
    const launchGoodLiveFetch = vi.fn<typeof fetch>(async () => {
      return new Response(
        JSON.stringify({
          campaigns: [
            {
              title: "Ramadan Community Iftar Fund",
              subtitle: "Provide warm meals for families in need.",
              slug: "ramadan-community-iftar",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });

    const liveService = new ContentService(
      {} as ExecutionContext,
      { CONTENT_CACHE: mockR2.bucket } as Env,
      { now: () => FIXED_NOW, fetchFn: launchGoodLiveFetch, log: () => undefined },
    );

    const liveCard = await liveService.getOptionalCharityCard();
    expect(optionalCharityCardSchema.parse(liveCard)).toBeTruthy();
    expect(liveCard).toEqual({
      title: "Seal the night with hidden charity",
      subtitle: "Provide warm meals for families in need.",
      campaignName: "Ramadan Community Iftar Fund",
      url: "https://www.launchgood.com/campaign/ramadan-community-iftar",
      source: "launchgood",
    });
    expect(mockR2.putSpy).toHaveBeenCalledTimes(1);

    const storedRaw = mockR2.store.get(CHARITY_CAMPAIGNS_CACHE_KEY);
    const storedEnvelope = JSON.parse(storedRaw ?? "{}") as {
      cachedAt: number;
      expiresAt: number;
    };
    expect(storedEnvelope.expiresAt - storedEnvelope.cachedAt).toBe(CHARITY_CAMPAIGNS_TTL_MS);

    // Second call hits fresh R2 cache with zero upstream fetch
    const noFetch = vi.fn<typeof fetch>();
    const cachedService = new ContentService(
      {} as ExecutionContext,
      { CONTENT_CACHE: mockR2.bucket } as Env,
      { now: () => FIXED_NOW, fetchFn: noFetch, log: () => undefined },
    );
    const cachedCard = await cachedService.getOptionalCharityCard();
    expect(cachedCard).toEqual(liveCard);
    expect(noFetch).not.toHaveBeenCalled();

    // Unsafe off-domain URL + empty R2 falls back cleanly to LaunchGood fallback card
    const cleanR2 = createMockR2Bucket();
    const unsafeFetch = vi.fn<typeof fetch>(async () => {
      return new Response(
        JSON.stringify({
          campaigns: [{ title: "Phishing", url: "https://evil.example/steal" }],
        }),
        { status: 200 },
      );
    });
    const fallbackService = new ContentService(
      {} as ExecutionContext,
      { CONTENT_CACHE: cleanR2.bucket } as Env,
      { now: () => FIXED_NOW, fetchFn: unsafeFetch, log: () => undefined },
    );
    const fallbackCard = await fallbackService.getOptionalCharityCard();
    expect(fallbackCard).toEqual(FALLBACK_CHARITY_CARD);
    expect(fallbackCard?.source).toBe("fallback");
    expect(fallbackCard?.url).toBe("https://www.launchgood.com/discover");
  });

  it("contains zero Quran ID, PayGood, OAuth, Date.now(), new Date(), or Math.random() in pure modules", () => {
    const testsDir = dirname(fileURLToPath(import.meta.url));
    const srcDir = join(testsDir, "..", "src");
    const allSrcFiles = collectTsFiles(srcDir);
    expect(allSrcFiles.length).toBeGreaterThan(0);

    for (const file of allSrcFiles) {
      const content = readFileSync(file, "utf8");
      expect(content, file).not.toMatch(/quran[\s_-]*id/i);
      expect(content, file).not.toMatch(/paygood/i);
      expect(content, file).not.toMatch(/authorization/i);
      expect(content, file).not.toMatch(/oauth/i);
      expect(content, file).not.toMatch(/\bDate\.now\b/);
      expect(content, file).not.toMatch(/\bMath\.random\b/);
    }

    for (const subDir of ["cache", "adapters", "fallback"]) {
      const pureFiles = collectTsFiles(join(srcDir, subDir));
      expect(pureFiles.length).toBeGreaterThan(0);
      for (const file of pureFiles) {
        const content = readFileSync(file, "utf8");
        expect(content, file).not.toMatch(/\bnew\s+Date\b/);
      }
    }
  });
});
