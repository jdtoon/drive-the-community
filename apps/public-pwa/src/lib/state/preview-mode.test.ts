import { CURATED_WORLD_CITIES } from "@final-third/solar-math";
import { describe, expect, it, vi } from "vitest";
import {
  buildPreviewGlobeSnapshot,
  buildSyntheticPreviewArc,
  createInitialPreviewWatchState,
  createPreviewDuas,
  dismissPreviewCard,
  isPreviewDuaId,
  PREVIEW_DUA_ID_PREFIX,
  recordPreviewAmeen,
} from "./preview-mode.js";
import { sendAmeen, sendFlag } from "./watch.js";

const FIXED_NOW = new Date("2026-12-09T12:00:00.000Z");
const JOHANNESBURG =
  CURATED_WORLD_CITIES.find((c) => c.id === "johannesburg") ?? CURATED_WORLD_CITIES[0];

describe("Judge Preview Mode isolation invariants", () => {
  it("creates 6 clearly synthetic multi-city sample duas prefixed with preview-", () => {
    const duas = createPreviewDuas(FIXED_NOW);
    expect(duas).toHaveLength(6);
    const shards = new Set(duas.map((d) => d.shard));
    expect(shards).toEqual(new Set(["emea", "apac", "americas"]));
    for (const dua of duas) {
      expect(dua.isSample).toBe(true);
      expect(isPreviewDuaId(dua.duaId)).toBe(true);
      expect(dua.duaId.startsWith(PREVIEW_DUA_ID_PREFIX)).toBe(true);
    }
  });

  it("builds a synthetic globe presence snapshot and deterministic cross-continent arcs", () => {
    const snapshot = buildPreviewGlobeSnapshot(JOHANNESBURG, FIXED_NOW);
    expect(snapshot.totalLightsAwake).toBeGreaterThan(0);
    expect(snapshot.activeCitiesCount).toBe(snapshot.beacons.length);
    expect(snapshot.recentArcs?.length).toBe(4);

    const arc0 = buildSyntheticPreviewArc(0, JOHANNESBURG, FIXED_NOW);
    const arc1 = buildSyntheticPreviewArc(1, JOHANNESBURG, FIXED_NOW);
    expect(arc0.toCity).toBe(JOHANNESBURG.name);
    expect(arc1.fromCity).not.toBe(arc1.toCity);
  });

  it("records synthetic Ameens idempotently in local state and emits a synthetic ripple arc", () => {
    const initial = createInitialPreviewWatchState(FIXED_NOW);
    const firstCard = initial.cards[0];
    const first = recordPreviewAmeen(initial, firstCard.duaId, JOHANNESBURG, FIXED_NOW);

    expect(first.alreadyRecorded).toBe(false);
    expect(first.ameenCount).toBe(firstCard.ameenCount + 1);
    expect(first.arc).not.toBeNull();
    expect(first.arc?.type).toBe("ameen");
    expect(first.arc?.fromCity).toBe(JOHANNESBURG.name);
    expect(first.arc?.toCity).toBe(firstCard.cityLabel);
    expect(initial.cards[0].ameenCount).toBe(firstCard.ameenCount);

    const second = recordPreviewAmeen(first.nextState, firstCard.duaId, JOHANNESBURG, FIXED_NOW);
    expect(second.alreadyRecorded).toBe(true);
    expect(second.ameenCount).toBe(first.ameenCount);
    expect(second.arc).toBeNull();
  });

  it("dismisses flagged sample cards locally without mutating prior state", () => {
    const initial = createInitialPreviewWatchState(FIXED_NOW);
    const targetId = initial.cards[0].duaId;
    const next = dismissPreviewCard(initial, targetId);

    expect(initial.cards).toHaveLength(6);
    expect(next.cards).toHaveLength(5);
    expect(next.cards.some((c) => c.duaId === targetId)).toBe(false);
  });

  it("blocks any network write in sendAmeen and sendFlag for preview- prefixed dua IDs", async () => {
    const fetchSpy = vi.fn<typeof fetch>();
    const ameenResult = await sendAmeen(fetchSpy, "preview-dua-01", "session-123");
    const flagResult = await sendFlag(fetchSpy, "preview-dua-01", "spam");

    expect(ameenResult.kind).toBe("error");
    expect(flagResult.kind).toBe("error");
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
