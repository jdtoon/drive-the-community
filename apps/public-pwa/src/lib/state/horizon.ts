import type { GlobePresenceSnapshot, GlobeRecentArc, RegionShard } from "@final-third/rpc-types";
import {
  buildFinalThirdIcs,
  CURATED_WORLD_CITIES,
  type CuratedCity,
  computeNightWindow,
  guessCityFromTimezone,
  type NightWindow,
} from "@final-third/solar-math";
import type { GlobeArcEvent, GlobeBeacon } from "../globe/index.js";

export type HorizonMode = "daytime" | "night" | "preview";

export interface HorizonModeState {
  readonly mode: HorizonMode;
  readonly isNightOrPreview: boolean;
  readonly hasDawnArrived: boolean;
}

export interface CityIcsPayload {
  readonly filename: string;
  readonly content: string;
  readonly mimeType: "text/calendar;charset=utf-8";
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * Formats an instant as `HH:MM` (24-hour) in the given IANA timezone.
 * Falls back to UTC if the runtime rejects the timezone string.
 */
export function formatTimeInTimezone(date: Date, timezone: string): string {
  const formatWithTz = (tz: string): string => {
    const formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: tz,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    const parts = formatter.formatToParts(date);
    const hourRaw = parts.find((p) => p.type === "hour")?.value ?? "00";
    const minuteRaw = parts.find((p) => p.type === "minute")?.value ?? "00";
    const hour = hourRaw === "24" ? "00" : hourRaw.padStart(2, "0");
    const minute = minuteRaw.padStart(2, "0");
    return `${hour}:${minute}`;
  };

  try {
    return formatWithTz(timezone);
  } catch {
    return formatWithTz("UTC");
  }
}

export function formatLocalNightWindow(window: NightWindow, timezone: string): string {
  const start = formatTimeInTimezone(window.finalThirdStartUtc, timezone);
  const end = formatTimeInTimezone(window.fajrUtc, timezone);
  return `${start} – ${end}`;
}

export function formatCountdownMinutes(totalMinutes: number): string {
  const clamped = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(clamped / 60);
  const minutes = clamped % 60;
  return `${pad2(hours)}:${pad2(minutes)}`;
}

export function detectInitialCity(timezone: string | undefined): CuratedCity {
  return guessCityFromTimezone(timezone?.trim() || "UTC");
}

export function buildCityIcsPayload(
  city: CuratedCity,
  window: NightWindow,
  now: Date,
): CityIcsPayload {
  const year = String(now.getUTCFullYear()).padStart(4, "0");
  const month = pad2(now.getUTCMonth() + 1);
  const day = pad2(now.getUTCDate());
  const uid = `thuluth-${city.id}-${year}${month}${day}@finalthird`;

  return {
    filename: `final-third-${city.id}.ics`,
    content: buildFinalThirdIcs(city.name, window, uid),
    mimeType: "text/calendar;charset=utf-8",
  };
}

export function getActiveCitiesInFinalThird(now: Date): readonly CuratedCity[] {
  return CURATED_WORLD_CITIES.filter(
    (city) => computeNightWindow(city.lat, city.lon, now).isInsideFinalThird,
  );
}

export function formatActiveBandSummary(activeCities: readonly CuratedCity[]): string {
  if (activeCities.length === 0) {
    return "GLOBAL FINAL THIRD WATCH";
  }
  const featured = activeCities.slice(0, 2).map((c) => c.name.toUpperCase());
  if (featured.length === 1) {
    return `FINAL THIRD NOW · ${featured[0]}`;
  }
  const extra = activeCities.length > 2 ? ` +${activeCities.length - 2}` : "";
  return `FINAL THIRD NOW · ${featured[0]} & ${featured[1]}${extra}`;
}

export function mergeRecentArcs(
  existing: readonly GlobeRecentArc[],
  incoming: readonly GlobeRecentArc[],
  maxItems = 12,
): GlobeRecentArc[] {
  const limit = Math.max(0, Math.floor(maxItems));
  if (limit === 0) return [];

  const arcMap = new Map<string, GlobeRecentArc>();
  for (const arc of existing) {
    const key = `${arc.type}|${arc.fromCity}|${arc.toCity}|${arc.ts}`;
    arcMap.set(key, arc);
  }
  for (const arc of incoming) {
    const key = `${arc.type}|${arc.fromCity}|${arc.toCity}|${arc.ts}`;
    arcMap.set(key, arc);
  }

  return Array.from(arcMap.values())
    .sort((a, b) => b.ts.localeCompare(a.ts))
    .slice(0, limit);
}

export function mergeRegionalSnapshot(
  currentGlobal: GlobePresenceSnapshot | null,
  regionalSnapshot: GlobePresenceSnapshot,
  shard: RegionShard,
): GlobePresenceSnapshot {
  const otherShardBeacons = (currentGlobal?.beacons ?? []).filter(
    (beacon) => beacon.shard !== shard,
  );
  const beacons = [...otherShardBeacons, ...regionalSnapshot.beacons].sort(
    (a, b) => b.activeCount - a.activeCount || a.cityLabel.localeCompare(b.cityLabel),
  );
  const totalLightsAwake = beacons.reduce((sum, beacon) => sum + beacon.activeCount, 0);
  const activeCitiesCount = beacons.filter((beacon) => beacon.activeCount > 0).length;
  const recentArcs = mergeRecentArcs(
    currentGlobal?.recentArcs ?? [],
    regionalSnapshot.recentArcs ?? [],
  );

  return {
    totalLightsAwake,
    activeCitiesCount,
    beacons,
    recentArcsCount: recentArcs.length,
    recentArcs,
    updatedAt: regionalSnapshot.updatedAt,
  };
}

export function mergeBeaconsWithCities(
  snapshot: GlobePresenceSnapshot | null,
  selectedCity: CuratedCity,
): readonly GlobeBeacon[] {
  const liveByKey = new Map<
    string,
    { activeCount: number; lat: number; lon: number; label: string }
  >();

  for (const beacon of snapshot?.beacons ?? []) {
    const key = beacon.cityLabel.trim().toLowerCase();
    const prev = liveByKey.get(key);
    liveByKey.set(key, {
      activeCount: (prev?.activeCount ?? 0) + beacon.activeCount,
      lat: beacon.lat,
      lon: beacon.lon,
      label: beacon.cityLabel,
    });
  }

  const matchedKeys = new Set<string>();
  const beacons: GlobeBeacon[] = CURATED_WORLD_CITIES.map((city) => {
    const key = city.name.toLowerCase();
    const live = liveByKey.get(key);
    if (live !== undefined) {
      matchedKeys.add(key);
    }
    const isUser = city.id === selectedCity.id;
    return {
      id: city.id,
      label: city.name,
      lat: city.lat,
      lon: city.lon,
      activeCount: live?.activeCount ?? 0,
      isUserCity: isUser,
    };
  });

  for (const [key, extra] of liveByKey.entries()) {
    if (matchedKeys.has(key)) continue;
    beacons.push({
      id: `live-${key.replace(/[^a-z0-9]+/g, "-")}`,
      label: extra.label,
      lat: extra.lat,
      lon: extra.lon,
      activeCount: extra.activeCount,
      isUserCity: false,
    });
  }

  return beacons;
}

export function deriveHorizonMode(params: {
  readonly window: NightWindow;
  readonly preview3am: boolean;
  readonly wasInsideFinalThird: boolean;
}): HorizonModeState {
  const { window, preview3am, wasInsideFinalThird } = params;
  const hasDawnArrived =
    (wasInsideFinalThird && !window.isInsideFinalThird) ||
    (window.isInsideFinalThird && window.minutesUntilFajr === 0);

  if (window.isInsideFinalThird && !hasDawnArrived) {
    return {
      mode: "night",
      isNightOrPreview: true,
      hasDawnArrived: false,
    };
  }

  if (preview3am) {
    return {
      mode: "preview",
      isNightOrPreview: true,
      hasDawnArrived,
    };
  }

  return {
    mode: "daytime",
    isNightOrPreview: false,
    hasDawnArrived,
  };
}

export function mapRecentArcToGlobeEvent(
  arc: GlobeRecentArc,
  index: number,
  persistent = false,
): GlobeArcEvent {
  return {
    id: `${arc.type}-${arc.fromCity}-${arc.toCity}-${arc.ts}-${index}`,
    kind: arc.type,
    from: { lat: arc.fromLat, lon: arc.fromLon, label: arc.fromCity },
    to: { lat: arc.toLat, lon: arc.toLon, label: arc.toCity },
    persistent,
  };
}

export function formatArcWhisper(arc: GlobeRecentArc): string {
  if (arc.type === "ameen") {
    return `Ameen light rising · ${arc.fromCity} → ${arc.toCity}`;
  }
  return `Quiet dua carried · ${arc.fromCity} → ${arc.toCity}`;
}

export function groupCitiesByRegion(
  cities: readonly CuratedCity[],
  query: string,
): Readonly<Record<CuratedCity["region"], readonly CuratedCity[]>> {
  const normalized = query.trim().toLowerCase();
  const filtered =
    normalized.length === 0
      ? cities
      : cities.filter(
          (c) =>
            c.name.toLowerCase().includes(normalized) ||
            c.country.toLowerCase().includes(normalized) ||
            c.region.toLowerCase().includes(normalized),
        );

  return {
    emea: filtered.filter((c) => c.region === "emea"),
    apac: filtered.filter((c) => c.region === "apac"),
    americas: filtered.filter((c) => c.region === "americas"),
  };
}
