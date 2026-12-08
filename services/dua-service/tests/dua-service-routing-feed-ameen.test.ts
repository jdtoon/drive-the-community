import {
  type DeleteByReceiptInput,
  type FlagDuaInput,
  type GetMyDuasInput,
  type ListNightWatchFeedInput,
  listNightWatchFeedOutputSchema,
  type RecordAmeenInput,
  type ResolveModerationItemInput,
  recordAmeenOutputSchema,
  type SubmitApprovedDuaInput,
  type SubmitHeldDuaInput,
} from "@final-third/rpc-types";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { handleRecordAmeen } from "../src/handlers/ameen.js";
import { handleListNightWatchFeed } from "../src/handlers/feed.js";
import { handleFlagDua, handleResolveModerationItem } from "../src/handlers/moderation.js";
import {
  handleDeleteByReceiptHash,
  handleGetMyDuasByReceiptHashes,
} from "../src/handlers/receipts.js";
import { handleSubmitApprovedDua, handleSubmitHeldDua } from "../src/handlers/submit.js";
import {
  buildApprovedInput,
  buildHeldInput,
  CREATED_AT,
  EXPIRES_AT,
  expectAppError,
  FIXED_NOW,
  makeHash,
} from "./fixtures.js";
import {
  countDuaRows,
  createDuaServiceTestHarness,
  type DuaServiceTestHarness,
} from "./sqlite-d1-harness.js";

describe("dua-service single-shard routing, validation, feed & ameen invariants", () => {
  let harness: DuaServiceTestHarness;

  beforeEach(() => {
    harness = createDuaServiceTestHarness();
  });

  afterEach(() => {
    harness.closeAll();
  });

  it("routes emea_*, apac_*, and amer_* strictly to their own shard and keeps non-matching shards empty", async () => {
    const emeaRes = await handleSubmitApprovedDua(
      harness.env,
      buildApprovedInput({ duaId: "emea_01JSHARD000001", shard: "emea" }),
    );
    expect(emeaRes.shard).toBe("emea");
    expect(countDuaRows(harness.shards.emea)).toBe(1);
    expect(countDuaRows(harness.shards.apac)).toBe(0);
    expect(countDuaRows(harness.shards.americas)).toBe(0);

    const apacRes = await handleSubmitApprovedDua(
      harness.env,
      buildApprovedInput({
        duaId: "apac_01JSHARD000002",
        shard: "apac",
        cityLabel: "Jakarta",
        receiptHash: makeHash("c"),
      }),
    );
    expect(apacRes.shard).toBe("apac");
    expect(countDuaRows(harness.shards.emea)).toBe(1);
    expect(countDuaRows(harness.shards.apac)).toBe(1);
    expect(countDuaRows(harness.shards.americas)).toBe(0);

    const amerRes = await handleSubmitApprovedDua(
      harness.env,
      buildApprovedInput({
        duaId: "amer_01JSHARD000003",
        shard: "americas",
        cityLabel: "Toronto",
        receiptHash: makeHash("d"),
      }),
    );
    expect(amerRes.shard).toBe("americas");
    expect(countDuaRows(harness.shards.emea)).toBe(1);
    expect(countDuaRows(harness.shards.apac)).toBe(1);
    expect(countDuaRows(harness.shards.americas)).toBe(1);
  });

  it("rejects shard/ID mismatches with AppError(SHARD_ROUTING_ERROR) and missing bindings with UPSTREAM_UNAVAILABLE", async () => {
    await expectAppError(
      () =>
        handleSubmitApprovedDua(
          harness.env,
          buildApprovedInput({ duaId: "apac_01JMISMATCH001", shard: "emea" }),
        ),
      "SHARD_ROUTING_ERROR",
    );
    await expectAppError(
      () =>
        handleSubmitHeldDua(
          harness.env,
          buildHeldInput({ duaId: "amer_01JMISMATCH002", shard: "apac" }),
        ),
      "SHARD_ROUTING_ERROR",
    );
    await expectAppError(
      () =>
        handleRecordAmeen(harness.env, {
          duaId: "emea_01JMISMATCH003",
          shard: "americas",
          deviceSessionHash: makeHash("e"),
          createdAt: FIXED_NOW.toISOString(),
        }),
      "SHARD_ROUTING_ERROR",
    );
    await expectAppError(
      () =>
        handleDeleteByReceiptHash(harness.env, {
          duaId: "apac_01JMISMATCH004",
          shard: "emea",
          receiptHash: makeHash("a"),
        }),
      "SHARD_ROUTING_ERROR",
    );
    await expectAppError(
      () =>
        handleFlagDua(harness.env, {
          duaId: "amer_01JMISMATCH005",
          shard: "emea",
          reason: "spam",
          reporterSessionHash: makeHash("f"),
          createdAt: FIXED_NOW.toISOString(),
        }),
      "SHARD_ROUTING_ERROR",
    );
    await expectAppError(
      () =>
        handleResolveModerationItem(harness.env, {
          duaId: "emea_01JMISMATCH006",
          shard: "apac",
          resolution: "approve",
          moderatorId: "mod-1",
          reasonNote: "Reviewed and approved.",
          resolvedAt: FIXED_NOW.toISOString(),
        }),
      "SHARD_ROUTING_ERROR",
    );

    expect(countDuaRows(harness.shards.emea)).toBe(0);
    expect(countDuaRows(harness.shards.apac)).toBe(0);
    expect(countDuaRows(harness.shards.americas)).toBe(0);

    await expectAppError(
      () => handleSubmitApprovedDua({}, buildApprovedInput()),
      "UPSTREAM_UNAVAILABLE",
    );
  });

  it("throws AppError(VALIDATION_ERROR) for invalid inputs and malformed cursors, never raw ZodError or SyntaxError", async () => {
    await expectAppError(
      () =>
        handleSubmitApprovedDua(harness.env, {
          ...buildApprovedInput(),
          text: "too short",
        } as SubmitApprovedDuaInput),
      "VALIDATION_ERROR",
    );
    await expectAppError(
      () =>
        handleSubmitHeldDua(harness.env, {
          ...buildHeldInput(),
          reasonCode: "",
        } as SubmitHeldDuaInput),
      "VALIDATION_ERROR",
    );
    await expectAppError(
      () =>
        handleListNightWatchFeed(
          harness.env,
          { shard: "emea", limit: 100 } as ListNightWatchFeedInput,
          { now: () => FIXED_NOW },
        ),
      "VALIDATION_ERROR",
    );
    await expectAppError(
      () =>
        handleRecordAmeen(harness.env, {
          duaId: "emea_01JTESTDUA000001",
          shard: "emea",
          deviceSessionHash: "not-a-sha256",
          createdAt: FIXED_NOW.toISOString(),
        } as RecordAmeenInput),
      "VALIDATION_ERROR",
    );
    await expectAppError(
      () =>
        handleGetMyDuasByReceiptHashes(
          harness.env,
          { receiptHashes: [] } as unknown as GetMyDuasInput,
          { now: () => FIXED_NOW },
        ),
      "VALIDATION_ERROR",
    );
    await expectAppError(
      () =>
        handleDeleteByReceiptHash(harness.env, {
          duaId: "emea_01JTESTDUA000001",
          shard: "emea",
          receiptHash: "short",
        } as DeleteByReceiptInput),
      "VALIDATION_ERROR",
    );
    await expectAppError(
      () =>
        handleFlagDua(harness.env, {
          duaId: "emea_01JTESTDUA000001",
          shard: "emea",
          reason: "invalid_reason",
          reporterSessionHash: makeHash("a"),
          createdAt: FIXED_NOW.toISOString(),
        } as unknown as FlagDuaInput),
      "VALIDATION_ERROR",
    );
    await expectAppError(
      () =>
        handleResolveModerationItem(harness.env, {
          duaId: "emea_01JTESTDUA000001",
          shard: "emea",
          resolution: "approve",
          moderatorId: "mod-1",
          reasonNote: "no",
          resolvedAt: FIXED_NOW.toISOString(),
        } as ResolveModerationItemInput),
      "VALIDATION_ERROR",
    );

    const malformedCursors = [
      "not*base64url",
      Buffer.from("no-separator", "utf8").toString("base64url"),
      Buffer.from("not-an-iso|emea_01JTESTDUA000001", "utf8").toString("base64url"),
      Buffer.from(`${CREATED_AT}|bad_id`, "utf8").toString("base64url"),
      Buffer.from(`${CREATED_AT}|apac_01JTESTDUA000001`, "utf8").toString("base64url"),
      Buffer.from([0xff, 0xfe, 0xfd]).toString("base64url"),
    ];
    for (const cursor of malformedCursors) {
      await expectAppError(
        () =>
          handleListNightWatchFeed(
            harness.env,
            { shard: "emea", cursor },
            { now: () => FIXED_NOW },
          ),
        "VALIDATION_ERROR",
      );
    }
  });

  it("lists Night Watch feed excluding expired/held/removed/deleted rows, handles empty and non-empty excludeIds, filters by category, and paginates deterministically", async () => {
    const now = new Date("2026-12-08T05:00:00.000Z");

    // 3 active healing duas (2 sharing the exact same createdAt to test id DESC tie-breaker)
    await handleSubmitApprovedDua(
      harness.env,
      buildApprovedInput({
        duaId: "emea_01JFEED000000001",
        category: "healing",
        createdAt: "2026-12-08T01:00:00.000Z",
        expiresAt: "2026-12-10T01:00:00.000Z",
      }),
    );
    await handleSubmitApprovedDua(
      harness.env,
      buildApprovedInput({
        duaId: "emea_01JFEED000000002",
        category: "healing",
        createdAt: "2026-12-08T03:00:00.000Z",
        expiresAt: "2026-12-10T03:00:00.000Z",
      }),
    );
    await handleSubmitApprovedDua(
      harness.env,
      buildApprovedInput({
        duaId: "emea_01JFEED000000003",
        category: "healing",
        createdAt: "2026-12-08T03:00:00.000Z",
        expiresAt: "2026-12-10T03:00:00.000Z",
      }),
    );
    // 1 active guidance dua
    await handleSubmitApprovedDua(
      harness.env,
      buildApprovedInput({
        duaId: "emea_01JFEED000000004",
        category: "guidance",
        createdAt: "2026-12-08T04:00:00.000Z",
        expiresAt: "2026-12-10T04:00:00.000Z",
      }),
    );
    // Expired boundary (expires_at === now) and strictly expired
    await handleSubmitApprovedDua(
      harness.env,
      buildApprovedInput({
        duaId: "emea_01JFEEDEXPIRED01",
        category: "healing",
        createdAt: "2026-12-06T05:00:00.000Z",
        expiresAt: now.toISOString(),
      }),
    );
    await handleSubmitApprovedDua(
      harness.env,
      buildApprovedInput({
        duaId: "emea_01JFEEDEXPIRED02",
        category: "healing",
        createdAt: "2026-12-06T04:00:00.000Z",
        expiresAt: "2026-12-08T04:59:59.000Z",
      }),
    );
    // Held, removed, and deleted_by_sender duas
    await handleSubmitHeldDua(harness.env, buildHeldInput({ duaId: "emea_01JFEEDHELD00001" }));
    await handleSubmitApprovedDua(
      harness.env,
      buildApprovedInput({
        duaId: "emea_01JFEEDREMOVED01",
        receiptHash: makeHash("e"),
      }),
    );
    await handleResolveModerationItem(harness.env, {
      duaId: "emea_01JFEEDREMOVED01",
      shard: "emea",
      resolution: "remove",
      moderatorId: "mod-1",
      reasonNote: "Removed for test coverage.",
      resolvedAt: now.toISOString(),
    });
    await handleSubmitApprovedDua(
      harness.env,
      buildApprovedInput({
        duaId: "emea_01JFEEDDELETED01",
        receiptHash: makeHash("f"),
      }),
    );
    await handleDeleteByReceiptHash(harness.env, {
      duaId: "emea_01JFEEDDELETED01",
      shard: "emea",
      receiptHash: makeHash("f"),
    });

    // Empty excludeIds: [] must not produce invalid SQL NOT IN ()
    const page1 = await handleListNightWatchFeed(
      harness.env,
      { shard: "emea", limit: 2, excludeIds: [] },
      { now: () => now },
    );
    expect(listNightWatchFeedOutputSchema.parse(page1)).toEqual(page1);
    expect(page1.items.map((item) => item.duaId)).toEqual([
      "emea_01JFEED000000004",
      "emea_01JFEED000000003",
    ]);
    expect(page1.nextCursor).not.toBeNull();

    const page2 = await handleListNightWatchFeed(
      harness.env,
      { shard: "emea", limit: 2, cursor: page1.nextCursor ?? undefined },
      { now: () => now },
    );
    expect(page2.items.map((item) => item.duaId)).toEqual([
      "emea_01JFEED000000002",
      "emea_01JFEED000000001",
    ]);
    expect(page2.nextCursor).toBeNull();

    // Category filter + non-empty excludeIds
    const healingFiltered = await handleListNightWatchFeed(
      harness.env,
      {
        shard: "emea",
        category: "healing",
        excludeIds: ["emea_01JFEED000000003"],
      },
      { now: () => now },
    );
    expect(healingFiltered.items.map((item) => item.duaId)).toEqual([
      "emea_01JFEED000000002",
      "emea_01JFEED000000001",
    ]);
  });

  it("enforces recordAmeen idempotency, watcher_city default, 12-city cap, optional NULL coords, and NOT_FOUND on inactive duas", async () => {
    const duaWithNullCoords = buildApprovedInput({
      duaId: "emea_01JAMEENNULL0001",
      cityLabel: "Fes",
      lat: undefined,
      lon: undefined,
    });
    await handleSubmitApprovedDua(harness.env, duaWithNullCoords);

    // First Ameen without watcherCityLabel -> defaults watcher_city to "Somewhere on Earth", omits duaLat/duaLon
    const first = await handleRecordAmeen(harness.env, {
      duaId: duaWithNullCoords.duaId,
      shard: "emea",
      deviceSessionHash: makeHash("1"),
      createdAt: "2026-12-08T03:00:00.000Z",
    });
    expect(recordAmeenOutputSchema.parse(first)).toEqual(first);
    expect(first).toEqual({
      duaId: duaWithNullCoords.duaId,
      shard: "emea",
      ameenCount: 1,
      alreadyRecorded: false,
      duaCityLabel: "Fes",
    });
    expect("duaLat" in first).toBe(false);
    expect("duaLon" in first).toBe(false);

    const receiptRow = harness.shards.emea.rawDb
      .prepare("SELECT watcher_city FROM ameen_receipts WHERE dua_id = ? AND voter_hash = ?")
      .get(duaWithNullCoords.duaId, makeHash("1")) as { watcher_city: string } | undefined;
    expect(receiptRow?.watcher_city).toBe("Somewhere on Earth");

    // Duplicate Ameen from same deviceSessionHash -> alreadyRecorded: true, ameenCount unchanged
    const duplicate = await handleRecordAmeen(harness.env, {
      duaId: duaWithNullCoords.duaId,
      shard: "emea",
      deviceSessionHash: makeHash("1"),
      watcherCityLabel: "Cairo",
      createdAt: "2026-12-08T03:01:00.000Z",
    });
    expect(recordAmeenOutputSchema.parse(duplicate)).toEqual(duplicate);
    expect(duplicate.alreadyRecorded).toBe(true);
    expect(duplicate.ameenCount).toBe(1);
    expect("duaLat" in duplicate).toBe(false);
    expect("duaLon" in duplicate).toBe(false);

    // 13 distinct watcher cities + 1 repeated city -> ameenCount reaches 15, distinct cities capped at 12
    const cities = [
      "London",
      "Paris",
      "Berlin",
      "Madrid",
      "Rome",
      "Vienna",
      "Athens",
      "Istanbul",
      "Cairo",
      "Rabat",
      "Tunis",
      "Amman",
      "Doha",
      "London",
    ];
    for (let i = 0; i < cities.length; i += 1) {
      const voterChar = (i + 2).toString(16);
      const res = await handleRecordAmeen(harness.env, {
        duaId: duaWithNullCoords.duaId,
        shard: "emea",
        deviceSessionHash: makeHash(voterChar),
        watcherCityLabel: cities[i],
        createdAt: "2026-12-08T03:05:00.000Z",
      });
      expect(res.alreadyRecorded).toBe(false);
      expect(res.ameenCount).toBe(i + 2);
    }

    const rowAfterCap = harness.shards.emea.rawDb
      .prepare("SELECT ameen_count, ameen_cities_json FROM duas WHERE id = ?")
      .get(duaWithNullCoords.duaId) as
      | { ameen_count: number; ameen_cities_json: string }
      | undefined;
    expect(rowAfterCap?.ameen_count).toBe(15);
    expect(JSON.parse(rowAfterCap?.ameen_cities_json ?? "[]")).toHaveLength(12);

    // Dua with coordinates includes duaLat & duaLon
    await handleSubmitApprovedDua(
      harness.env,
      buildApprovedInput({
        duaId: "emea_01JAMEENCOORDS01",
        lat: 21.4225,
        lon: 39.8262,
      }),
    );
    const withCoords = await handleRecordAmeen(harness.env, {
      duaId: "emea_01JAMEENCOORDS01",
      shard: "emea",
      deviceSessionHash: makeHash("a"),
      watcherCityLabel: "Madinah",
      createdAt: "2026-12-08T03:10:00.000Z",
    });
    expect(recordAmeenOutputSchema.parse(withCoords)).toEqual(withCoords);
    expect(withCoords.duaLat).toBe(21.4225);
    expect(withCoords.duaLon).toBe(39.8262);

    // NOT_FOUND on missing, expired, held, removed, deleted duas
    await expectAppError(
      () =>
        handleRecordAmeen(harness.env, {
          duaId: "emea_01JMISSING000001",
          shard: "emea",
          deviceSessionHash: makeHash("a"),
          createdAt: FIXED_NOW.toISOString(),
        }),
      "NOT_FOUND",
    );
    await expectAppError(
      () =>
        handleRecordAmeen(harness.env, {
          duaId: "emea_01JAMEENCOORDS01",
          shard: "emea",
          deviceSessionHash: makeHash("b"),
          createdAt: EXPIRES_AT,
        }),
      "NOT_FOUND",
    );

    await handleSubmitHeldDua(harness.env, buildHeldInput({ duaId: "emea_01JHELDAMEEN001" }));
    await expectAppError(
      () =>
        handleRecordAmeen(harness.env, {
          duaId: "emea_01JHELDAMEEN001",
          shard: "emea",
          deviceSessionHash: makeHash("b"),
          createdAt: FIXED_NOW.toISOString(),
        }),
      "NOT_FOUND",
    );

    await handleSubmitApprovedDua(
      harness.env,
      buildApprovedInput({
        duaId: "emea_01JDELETEDAMEEN1",
        receiptHash: makeHash("e"),
      }),
    );
    await handleDeleteByReceiptHash(harness.env, {
      duaId: "emea_01JDELETEDAMEEN1",
      shard: "emea",
      receiptHash: makeHash("e"),
    });
    await expectAppError(
      () =>
        handleRecordAmeen(harness.env, {
          duaId: "emea_01JDELETEDAMEEN1",
          shard: "emea",
          deviceSessionHash: makeHash("b"),
          createdAt: FIXED_NOW.toISOString(),
        }),
      "NOT_FOUND",
    );

    await handleSubmitApprovedDua(
      harness.env,
      buildApprovedInput({
        duaId: "emea_01JREMOVEDAMEEN1",
        receiptHash: makeHash("f"),
      }),
    );
    await handleResolveModerationItem(harness.env, {
      duaId: "emea_01JREMOVEDAMEEN1",
      shard: "emea",
      resolution: "remove",
      moderatorId: "mod-1",
      reasonNote: "Removed before ameen test.",
      resolvedAt: FIXED_NOW.toISOString(),
    });
    await expectAppError(
      () =>
        handleRecordAmeen(harness.env, {
          duaId: "emea_01JREMOVEDAMEEN1",
          shard: "emea",
          deviceSessionHash: makeHash("b"),
          createdAt: FIXED_NOW.toISOString(),
        }),
      "NOT_FOUND",
    );
  });
});
