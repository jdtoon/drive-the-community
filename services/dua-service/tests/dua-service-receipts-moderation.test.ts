import { getMyDuasOutputSchema } from "@final-third/rpc-types";
import { makeDuaId } from "@final-third/shard-router";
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
  EXPIRES_AT,
  expectAppError,
  FIXED_NOW,
  makeHash,
} from "./fixtures.js";
import { createDuaServiceTestHarness, type DuaServiceTestHarness } from "./sqlite-d1-harness.js";

describe("dua-service receipts, sender deletion, community flags & moderation resolution invariants", () => {
  let harness: DuaServiceTestHarness;

  beforeEach(() => {
    harness = createDuaServiceTestHarness();
  });

  afterEach(() => {
    harness.closeAll();
  });

  it("maps statuses, computes citiesReached, excludes deleted_by_sender, and supports single-shard and 3-shard fan-out in getMyDuasByReceiptHashes", async () => {
    const hashApproved = makeHash("1");
    const hashHeld = makeHash("2");
    const hashRemoved = makeHash("3");
    const hashExpiredActive = makeHash("4");
    const hashExpiredHeld = makeHash("5");
    const hashDeleted = makeHash("6");

    await handleSubmitApprovedDua(
      harness.env,
      buildApprovedInput({
        duaId: "emea_01JMY00000000001",
        shard: "emea",
        receiptHash: hashApproved,
        createdAt: "2026-12-08T02:50:00.000Z",
      }),
    );
    await handleRecordAmeen(harness.env, {
      duaId: "emea_01JMY00000000001",
      shard: "emea",
      deviceSessionHash: makeHash("a"),
      watcherCityLabel: "Makkah",
      createdAt: "2026-12-08T02:51:00.000Z",
    });
    await handleRecordAmeen(harness.env, {
      duaId: "emea_01JMY00000000001",
      shard: "emea",
      deviceSessionHash: makeHash("b"),
      watcherCityLabel: "Madinah",
      createdAt: "2026-12-08T02:52:00.000Z",
    });

    await handleSubmitHeldDua(
      harness.env,
      buildHeldInput({
        duaId: "apac_01JMY00000000002",
        shard: "apac",
        receiptHash: hashHeld,
        createdAt: "2026-12-08T02:40:00.000Z",
      }),
    );

    await handleSubmitApprovedDua(
      harness.env,
      buildApprovedInput({
        duaId: "amer_01JMY00000000003",
        shard: "americas",
        receiptHash: hashRemoved,
        createdAt: "2026-12-08T02:30:00.000Z",
      }),
    );
    await handleResolveModerationItem(harness.env, {
      duaId: "amer_01JMY00000000003",
      shard: "americas",
      resolution: "remove",
      moderatorId: "mod-1",
      reasonNote: "Removed for policy review.",
      resolvedAt: FIXED_NOW.toISOString(),
    });

    await handleSubmitApprovedDua(
      harness.env,
      buildApprovedInput({
        duaId: "emea_01JMY00000000004",
        shard: "emea",
        receiptHash: hashExpiredActive,
        createdAt: "2026-12-06T02:00:00.000Z",
        expiresAt: FIXED_NOW.toISOString(),
      }),
    );

    await handleSubmitHeldDua(
      harness.env,
      buildHeldInput({
        duaId: "apac_01JMY00000000005",
        shard: "apac",
        receiptHash: hashExpiredHeld,
        createdAt: "2026-12-06T01:00:00.000Z",
        expiresAt: "2026-12-08T02:59:59.000Z",
      }),
    );

    await handleSubmitApprovedDua(
      harness.env,
      buildApprovedInput({
        duaId: "emea_01JMY00000000006",
        shard: "emea",
        receiptHash: hashDeleted,
        createdAt: "2026-12-08T02:55:00.000Z",
      }),
    );
    await handleDeleteByReceiptHash(harness.env, {
      duaId: "emea_01JMY00000000006",
      shard: "emea",
      receiptHash: hashDeleted,
    });

    const allHashes = [
      hashApproved,
      hashHeld,
      hashRemoved,
      hashExpiredActive,
      hashExpiredHeld,
      hashDeleted,
    ];

    const singleShard = await handleGetMyDuasByReceiptHashes(
      harness.env,
      { shard: "emea", receiptHashes: allHashes },
      { now: () => FIXED_NOW },
    );
    expect(getMyDuasOutputSchema.parse(singleShard)).toEqual(singleShard);
    expect(singleShard.items.map((item) => [item.duaId, item.status, item.citiesReached])).toEqual([
      ["emea_01JMY00000000001", "approved", 2],
      ["emea_01JMY00000000004", "expired", 0],
    ]);

    const fanOut = await handleGetMyDuasByReceiptHashes(
      harness.env,
      { receiptHashes: allHashes },
      { now: () => FIXED_NOW },
    );
    expect(getMyDuasOutputSchema.parse(fanOut)).toEqual(fanOut);
    expect(fanOut.items.map((item) => [item.duaId, item.shard, item.status])).toEqual([
      ["emea_01JMY00000000001", "emea", "approved"],
      ["apac_01JMY00000000002", "apac", "flagged_review"],
      ["amer_01JMY00000000003", "americas", "removed"],
      ["emea_01JMY00000000004", "emea", "expired"],
      ["apac_01JMY00000000005", "apac", "expired"],
    ]);
  });

  it("verifies receiptHash in deleteByReceiptHash, rejects mismatches with INVALID_RECEIPT, scrubs body/coords, and hides immediately", async () => {
    const receiptHash = makeHash("a");
    const wrongHash = makeHash("b");
    const duaId = "emea_01JDELETE0000001";

    await handleSubmitApprovedDua(
      harness.env,
      buildApprovedInput({
        duaId,
        receiptHash,
        text: "Sensitive personal supplication that must be scrubbed on delete.",
        lat: 30.0444,
        lon: 31.2357,
      }),
    );

    await expectAppError(
      () =>
        handleDeleteByReceiptHash(harness.env, {
          duaId,
          shard: "emea",
          receiptHash: wrongHash,
        }),
      "INVALID_RECEIPT",
    );

    // Row remains active and un-scrubbed after failed receipt verification
    const feedBefore = await handleListNightWatchFeed(
      harness.env,
      { shard: "emea" },
      { now: () => FIXED_NOW },
    );
    expect(feedBefore.items.map((item) => item.duaId)).toEqual([duaId]);

    const deleted = await handleDeleteByReceiptHash(harness.env, {
      duaId,
      shard: "emea",
      receiptHash,
    });
    expect(deleted).toEqual({ deleted: true, duaId, shard: "emea" });

    // Verify D1 row scrubbed cleanly
    const rawRow = harness.shards.emea.rawDb
      .prepare("SELECT status, body, origin_lat, origin_lon FROM duas WHERE id = ?")
      .get(duaId) as
      | { status: string; body: string; origin_lat: number | null; origin_lon: number | null }
      | undefined;
    expect(rawRow).toEqual({
      status: "deleted_by_sender",
      body: "[deleted]",
      origin_lat: null,
      origin_lon: null,
    });

    // Hidden immediately from Night Watch feed and My Duas
    const feedAfter = await handleListNightWatchFeed(
      harness.env,
      { shard: "emea" },
      { now: () => FIXED_NOW },
    );
    expect(feedAfter.items).toHaveLength(0);

    const myDuasAfter = await handleGetMyDuasByReceiptHashes(
      harness.env,
      { shard: "emea", receiptHashes: [receiptHash] },
      { now: () => FIXED_NOW },
    );
    expect(myDuasAfter.items).toHaveLength(0);

    // Second delete and missing dua return deleted: false
    const secondDelete = await handleDeleteByReceiptHash(harness.env, {
      duaId,
      shard: "emea",
      receiptHash,
    });
    expect(secondDelete).toEqual({ deleted: false, duaId, shard: "emea" });

    const missingDelete = await handleDeleteByReceiptHash(harness.env, {
      duaId: "emea_01JMISSING000001",
      shard: "emea",
      receiptHash,
    });
    expect(missingDelete).toEqual({
      deleted: false,
      duaId: "emea_01JMISSING000001",
      shard: "emea",
    });
  });

  it("enforces flagDua per-reporter idempotency and auto-holds at threshold 3", async () => {
    const duaId = "emea_01JFLAG000000001";
    await handleSubmitApprovedDua(harness.env, buildApprovedInput({ duaId }));

    const r1First = await handleFlagDua(harness.env, {
      duaId,
      shard: "emea",
      reason: "spam",
      reporterSessionHash: makeHash("1"),
      createdAt: FIXED_NOW.toISOString(),
    });
    expect(r1First).toEqual({ flagged: true, duaId, shard: "emea", flagCount: 1, autoHeld: false });

    // Duplicate reporter does not increment flagCount
    const r1Repeat = await handleFlagDua(harness.env, {
      duaId,
      shard: "emea",
      reason: "spam",
      reporterSessionHash: makeHash("1"),
      createdAt: FIXED_NOW.toISOString(),
    });
    expect(r1Repeat).toEqual({
      flagged: false,
      duaId,
      shard: "emea",
      flagCount: 1,
      autoHeld: false,
    });

    const r2 = await handleFlagDua(harness.env, {
      duaId,
      shard: "emea",
      reason: "personal_info",
      reporterSessionHash: makeHash("2"),
      createdAt: FIXED_NOW.toISOString(),
    });
    expect(r2).toEqual({ flagged: true, duaId, shard: "emea", flagCount: 2, autoHeld: false });

    // 3rd distinct reporter triggers auto-hold
    const r3 = await handleFlagDua(harness.env, {
      duaId,
      shard: "emea",
      reason: "inappropriate",
      reporterSessionHash: makeHash("3"),
      createdAt: FIXED_NOW.toISOString(),
    });
    expect(r3).toEqual({ flagged: true, duaId, shard: "emea", flagCount: 3, autoHeld: true });

    const feedAfterHold = await handleListNightWatchFeed(
      harness.env,
      { shard: "emea" },
      { now: () => FIXED_NOW },
    );
    expect(feedAfterHold.items).toHaveLength(0);

    await expectAppError(
      () =>
        handleFlagDua(harness.env, {
          duaId,
          shard: "emea",
          reason: "spam",
          reporterSessionHash: makeHash("4"),
          createdAt: FIXED_NOW.toISOString(),
        }),
      "NOT_FOUND",
    );
  });

  it("resolves held duas by direct duaId and by audit_event_id fallback for approve, remove, and confirm_crisis_hold", async () => {
    // 1. Direct ID approval
    const directHeldId = "emea_01JDIRECTHELD001";
    await handleSubmitHeldDua(
      harness.env,
      buildHeldInput({
        duaId: directHeldId,
        auditEventId: "aaaaaaaa-1111-4111-8111-111111111111",
      }),
    );

    const directApprove = await handleResolveModerationItem(harness.env, {
      duaId: directHeldId,
      shard: "emea",
      resolution: "approve",
      moderatorId: "mod-1",
      reasonNote: "Approved sincere supplication.",
      resolvedAt: FIXED_NOW.toISOString(),
    });
    expect(directApprove).toEqual({
      duaId: directHeldId,
      shard: "emea",
      resolution: "approve",
      resolved: true,
    });

    const feedAfterApprove = await handleListNightWatchFeed(
      harness.env,
      { shard: "emea" },
      { now: () => FIXED_NOW },
    );
    expect(feedAfterApprove.items.map((item) => item.duaId)).toEqual([directHeldId]);

    // 2. Pre-publish held dua resolved via synthetic makeDuaId(shard, auditEventId) -> approve
    const auditEventApprove = "bbbbbbbb-2222-4222-8222-222222222222";
    const heldRealIdApprove = "apac_01JREALHELD00001";
    await handleSubmitHeldDua(
      harness.env,
      buildHeldInput({
        duaId: heldRealIdApprove,
        shard: "apac",
        auditEventId: auditEventApprove,
        receiptHash: makeHash("c"),
      }),
    );

    const syntheticApproveId = makeDuaId("apac", auditEventApprove);
    const fallbackApprove = await handleResolveModerationItem(harness.env, {
      duaId: syntheticApproveId,
      shard: "apac",
      resolution: "approve",
      moderatorId: "mod-2",
      reasonNote: "Approved pre-publish hold via audit event ID.",
      resolvedAt: FIXED_NOW.toISOString(),
    });
    expect(fallbackApprove).toEqual({
      duaId: syntheticApproveId,
      shard: "apac",
      resolution: "approve",
      resolved: true,
    });

    const apacFeed = await handleListNightWatchFeed(
      harness.env,
      { shard: "apac" },
      { now: () => FIXED_NOW },
    );
    expect(apacFeed.items.map((item) => item.duaId)).toEqual([heldRealIdApprove]);

    // 3. Pre-publish held dua resolved via synthetic makeDuaId(shard, auditEventId) -> confirm_crisis_hold
    const auditEventCrisis = "cccccccc-3333-4333-8333-333333333333";
    const heldRealIdCrisis = "amer_01JREALCRISIS001";
    await handleSubmitHeldDua(
      harness.env,
      buildHeldInput({
        duaId: heldRealIdCrisis,
        shard: "americas",
        auditEventId: auditEventCrisis,
        receiptHash: makeHash("d"),
        lat: 43.6532,
        lon: -79.3832,
        expiresAt: EXPIRES_AT,
      }),
    );

    const syntheticCrisisId = makeDuaId("americas", auditEventCrisis);
    const fallbackCrisis = await handleResolveModerationItem(harness.env, {
      duaId: syntheticCrisisId,
      shard: "americas",
      resolution: "confirm_crisis_hold",
      moderatorId: "mod-3",
      reasonNote: "Confirmed crisis hold and scrubbed text.",
      resolvedAt: FIXED_NOW.toISOString(),
    });
    expect(fallbackCrisis).toEqual({
      duaId: syntheticCrisisId,
      shard: "americas",
      resolution: "confirm_crisis_hold",
      resolved: true,
    });

    const scrubbedRow = harness.shards.americas.rawDb
      .prepare("SELECT status, body, origin_lat, origin_lon FROM duas WHERE id = ?")
      .get(heldRealIdCrisis) as
      | { status: string; body: string; origin_lat: number | null; origin_lon: number | null }
      | undefined;
    expect(scrubbedRow).toEqual({
      status: "removed",
      body: "[removed]",
      origin_lat: null,
      origin_lon: null,
    });

    // 4. Cannot overwrite deleted_by_sender via remove
    const deletedId = "emea_01JDELGUARD00001";
    await handleSubmitApprovedDua(
      harness.env,
      buildApprovedInput({ duaId: deletedId, receiptHash: makeHash("e") }),
    );
    await handleDeleteByReceiptHash(harness.env, {
      duaId: deletedId,
      shard: "emea",
      receiptHash: makeHash("e"),
    });
    const removeDeleted = await handleResolveModerationItem(harness.env, {
      duaId: deletedId,
      shard: "emea",
      resolution: "remove",
      moderatorId: "mod-4",
      reasonNote: "Attempted removal after sender delete.",
      resolvedAt: FIXED_NOW.toISOString(),
    });
    expect(removeDeleted.resolved).toBe(false);

    const rowStillDeleted = harness.shards.emea.rawDb
      .prepare("SELECT status, body FROM duas WHERE id = ?")
      .get(deletedId) as { status: string; body: string } | undefined;
    expect(rowStillDeleted).toEqual({ status: "deleted_by_sender", body: "[deleted]" });
  });
});
