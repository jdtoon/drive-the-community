import { makeDuaId } from "@final-third/shard-router";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { handleRecordAmeen } from "../src/handlers/ameen.js";
import { handleListNightWatchFeed } from "../src/handlers/feed.js";
import { handleGetMyDuasByReceiptHashes } from "../src/handlers/receipts.js";
import { handleSubmitApprovedDua } from "../src/handlers/submit.js";
import { buildApprovedInput, FIXED_NOW, makeHash } from "./fixtures.js";
import { createDuaServiceTestHarness, type DuaServiceTestHarness } from "./sqlite-d1-harness.js";

describe("dua-service regression invariants", () => {
  let harness: DuaServiceTestHarness;

  beforeEach(() => {
    harness = createDuaServiceTestHarness();
  });

  afterEach(() => {
    harness.closeAll();
  });

  it("preserves all 3 distinct watcher cities and reaches ameenCount 3 across concurrent Promise.all recordAmeen calls", async () => {
    const duaId = "emea_01JCONCURRENT001";
    const receiptHash = makeHash("1");
    await handleSubmitApprovedDua(
      harness.env,
      buildApprovedInput({
        duaId,
        receiptHash,
      }),
    );

    const results = await Promise.all([
      handleRecordAmeen(harness.env, {
        duaId,
        shard: "emea",
        deviceSessionHash: makeHash("a"),
        watcherCityLabel: "London",
        createdAt: FIXED_NOW.toISOString(),
      }),
      handleRecordAmeen(harness.env, {
        duaId,
        shard: "emea",
        deviceSessionHash: makeHash("b"),
        watcherCityLabel: "Paris",
        createdAt: FIXED_NOW.toISOString(),
      }),
      handleRecordAmeen(harness.env, {
        duaId,
        shard: "emea",
        deviceSessionHash: makeHash("c"),
        watcherCityLabel: "Berlin",
        createdAt: FIXED_NOW.toISOString(),
      }),
    ]);

    expect(results.every((r) => r.alreadyRecorded === false)).toBe(true);
    expect(Math.max(...results.map((r) => r.ameenCount))).toBe(3);

    const rawRow = harness.shards.emea.rawDb
      .prepare("SELECT ameen_count, ameen_cities_json FROM duas WHERE id = ?")
      .get(duaId) as { ameen_count: number; ameen_cities_json: string } | undefined;
    expect(rawRow?.ameen_count).toBe(3);
    const parsedCities = JSON.parse(rawRow?.ameen_cities_json ?? "[]") as string[];
    expect(parsedCities).toHaveLength(3);
    expect(new Set(parsedCities)).toEqual(new Set(["London", "Paris", "Berlin"]));

    const mine = await handleGetMyDuasByReceiptHashes(
      harness.env,
      { shard: "emea", receiptHashes: [receiptHash] },
      { now: () => FIXED_NOW },
    );
    expect(mine.items).toHaveLength(1);
    expect(mine.items[0]?.ameenCount).toBe(3);
    expect(mine.items[0]?.citiesReached).toBe(3);
  });

  it("returns ameenCount: 1 for both concurrent Promise.all recordAmeen calls sharing the same deviceSessionHash", async () => {
    const duaId = "emea_01JCONCURRENTDUP1";
    await handleSubmitApprovedDua(harness.env, buildApprovedInput({ duaId }));

    const deviceSessionHash = makeHash("d");
    const [first, second] = await Promise.all([
      handleRecordAmeen(harness.env, {
        duaId,
        shard: "emea",
        deviceSessionHash,
        watcherCityLabel: "London",
        createdAt: FIXED_NOW.toISOString(),
      }),
      handleRecordAmeen(harness.env, {
        duaId,
        shard: "emea",
        deviceSessionHash,
        watcherCityLabel: "London",
        createdAt: FIXED_NOW.toISOString(),
      }),
    ]);

    const sortedByAlready = [first, second].sort(
      (a, b) => Number(a.alreadyRecorded) - Number(b.alreadyRecorded),
    );
    expect(sortedByAlready[0]).toMatchObject({ ameenCount: 1, alreadyRecorded: false });
    expect(sortedByAlready[1]).toMatchObject({ ameenCount: 1, alreadyRecorded: true });
  });

  it("excludes non-canonical ISO expires_at ('2026-12-08T03:00:00Z') when now is '2026-12-08T03:00:00.001Z'", async () => {
    const duaId = "emea_01JNONCANONISO01";
    await handleSubmitApprovedDua(
      harness.env,
      buildApprovedInput({
        duaId,
        createdAt: "2026-12-06T03:00:00Z",
        expiresAt: "2026-12-08T03:00:00Z",
      }),
    );

    const beforeExpiry = await handleListNightWatchFeed(
      harness.env,
      { shard: "emea" },
      { now: () => new Date("2026-12-08T02:59:59.999Z") },
    );
    expect(beforeExpiry.items.map((item) => item.duaId)).toEqual([duaId]);

    const afterExpiry = await handleListNightWatchFeed(
      harness.env,
      { shard: "emea" },
      { now: () => new Date("2026-12-08T03:00:00.001Z") },
    );
    expect(afterExpiry.items).toHaveLength(0);
  });

  it("paginates cleanly with max-length duaId (makeDuaId('emea', 'A'.repeat(64))) and emits nextCursor <= 128 chars", async () => {
    const maxId1 = makeDuaId("emea", "A".repeat(64));
    const maxId2 = makeDuaId("emea", "B".repeat(64));

    await handleSubmitApprovedDua(
      harness.env,
      buildApprovedInput({
        duaId: maxId2,
        createdAt: "2026-12-08T02:10:00.000Z",
        expiresAt: "2026-12-10T02:10:00.000Z",
      }),
    );
    await handleSubmitApprovedDua(
      harness.env,
      buildApprovedInput({
        duaId: maxId1,
        createdAt: "2026-12-08T02:05:00.000Z",
        expiresAt: "2026-12-10T02:05:00.000Z",
      }),
    );

    const page1 = await handleListNightWatchFeed(
      harness.env,
      { shard: "emea", limit: 1 },
      { now: () => FIXED_NOW },
    );
    expect(page1.items.map((item) => item.duaId)).toEqual([maxId2]);
    expect(page1.nextCursor).not.toBeNull();
    expect((page1.nextCursor ?? "").length).toBeLessThanOrEqual(128);

    const page2 = await handleListNightWatchFeed(
      harness.env,
      { shard: "emea", limit: 1, cursor: page1.nextCursor ?? undefined },
      { now: () => FIXED_NOW },
    );
    expect(page2.items.map((item) => item.duaId)).toEqual([maxId1]);
    expect(page2.nextCursor).toBeNull();
  });
});
