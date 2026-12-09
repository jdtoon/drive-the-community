import type {
  OptionalCharityCard,
  QiyamContentResponse,
  QiyamPassage,
} from "@final-third/rpc-types";
import type { NightWindow } from "@final-third/solar-math";
import { BUNDLED_ALL_QIYAM_PASSAGES } from "../qiyam/offline-passages.js";
import { formatCountdownMinutes, formatTimeInTimezone } from "./horizon.js";

export type QiyamTab = "quran" | "prophetic_duas";

export interface FajrArcState {
  /** Normalized progress in [0, 1] across the Final Third window (0 at start, 1 at Fajr). */
  readonly progress: number;
  readonly remainingLabel: string;
  readonly fajrTimeLabel: string;
  readonly windowLabel: string;
  readonly isInsideFinalThird: boolean;
  readonly hasDawnArrived: boolean;
}

export interface QiyamContentState {
  readonly quranPassages: readonly QiyamPassage[];
  readonly propheticDuas: readonly QiyamPassage[];
  readonly charityCard: OptionalCharityCard | null;
  readonly source: "live" | "r2_cache" | "bundled_fallback";
  readonly offlineFallback: boolean;
}

export function computeFajrArcProgress(
  window: NightWindow,
  timezone: string,
  now: Date,
): FajrArcState {
  const startMs = window.finalThirdStartUtc.getTime();
  const endMs = window.fajrUtc.getTime();
  const nowMs = now.getTime();
  const spanMs = Math.max(1, endMs - startMs);

  let progress = 0;
  let hasDawnArrived = false;
  if (nowMs >= endMs) {
    progress = 1;
    hasDawnArrived = true;
  } else if (nowMs > startMs) {
    progress = Math.min(1, Math.max(0, (nowMs - startMs) / spanMs));
  }

  const remainingMinutes = Math.max(0, (endMs - nowMs) / 60_000);
  const startLabel = formatTimeInTimezone(window.finalThirdStartUtc, timezone);
  const fajrTimeLabel = formatTimeInTimezone(window.fajrUtc, timezone);

  return {
    progress,
    remainingLabel: formatCountdownMinutes(remainingMinutes),
    fajrTimeLabel,
    windowLabel: `${startLabel} – ${fajrTimeLabel}`,
    isInsideFinalThird: window.isInsideFinalThird,
    hasDawnArrived,
  };
}

export function splitPassagesByTab(passages: readonly QiyamPassage[]): {
  readonly quranPassages: readonly QiyamPassage[];
  readonly propheticDuas: readonly QiyamPassage[];
} {
  const quranPassages = passages.filter((p) => p.kind === "quran");
  const propheticDuas = passages.filter((p) => p.kind === "prophetic_dua");
  return {
    quranPassages:
      quranPassages.length > 0
        ? quranPassages
        : BUNDLED_ALL_QIYAM_PASSAGES.filter((p) => p.kind === "quran"),
    propheticDuas:
      propheticDuas.length > 0
        ? propheticDuas
        : BUNDLED_ALL_QIYAM_PASSAGES.filter((p) => p.kind === "prophetic_dua"),
  };
}

export function createBundledQiyamContent(): QiyamContentState {
  const split = splitPassagesByTab(BUNDLED_ALL_QIYAM_PASSAGES);
  return {
    ...split,
    charityCard: null,
    source: "bundled_fallback",
    offlineFallback: true,
  };
}

export async function fetchQiyamContent(fetchFn: typeof fetch): Promise<QiyamContentState> {
  try {
    const response = await fetchFn("/api/qiyam/content", {
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      return createBundledQiyamContent();
    }
    const payload = (await response.json()) as QiyamContentResponse;
    if (!payload?.passages?.passages || !Array.isArray(payload.passages.passages)) {
      return createBundledQiyamContent();
    }
    const split = splitPassagesByTab(payload.passages.passages);
    return {
      ...split,
      charityCard: payload.charityCard ?? null,
      source: payload.passages.source ?? "bundled_fallback",
      offlineFallback: false,
    };
  } catch {
    return createBundledQiyamContent();
  }
}
