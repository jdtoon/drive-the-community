import type { GlobePresenceSnapshot, GlobeRecentArc, NightWatchCard } from "@final-third/rpc-types";
import type { CuratedCity } from "@final-third/solar-math";

type SyntheticBeacon = GlobePresenceSnapshot["beacons"][number];

export const PREVIEW_DUA_ID_PREFIX = "preview-";

export const PREVIEW_BANNER_LABEL = "Preview Mode · Simulated 3 AM Watch";

export type WatchCardItem = Omit<NightWatchCard, "duaId"> & {
  readonly duaId: string;
};

export interface PreviewDuaCard extends WatchCardItem {
  readonly isSample: true;
  readonly lat: number;
  readonly lon: number;
}

export interface PreviewWatchState {
  readonly cards: readonly PreviewDuaCard[];
  readonly ameenSentIds: Readonly<Record<string, boolean>>;
  readonly syntheticArcs: readonly GlobeRecentArc[];
}

export interface PreviewAmeenResult {
  readonly nextState: PreviewWatchState;
  readonly ameenCount: number;
  readonly alreadyRecorded: boolean;
  readonly arc: GlobeRecentArc | null;
}

interface PreviewSampleSeed {
  readonly id: string;
  readonly cityLabel: string;
  readonly shard: NightWatchCard["shard"];
  readonly category: NightWatchCard["category"];
  readonly text: string;
  readonly ameenCount: number;
  readonly minutesAgo: number;
  readonly lat: number;
  readonly lon: number;
}

const PREVIEW_SAMPLE_SEEDS: readonly PreviewSampleSeed[] = [
  {
    id: `${PREVIEW_DUA_ID_PREFIX}dua-01`,
    cityLabel: "Istanbul",
    shard: "emea",
    category: "healing",
    text: "O Allah, grant my mother gentle strength tonight and ease every quiet ache before Fajr.",
    ameenCount: 14,
    minutesAgo: 9,
    lat: 41.0082,
    lon: 28.9784,
  },
  {
    id: `${PREVIEW_DUA_ID_PREFIX}dua-02`,
    cityLabel: "Jakarta",
    shard: "apac",
    category: "family",
    text: "Ya Rabb, place sakinah and patience in our home, and guide our children toward what pleases You.",
    ameenCount: 19,
    minutesAgo: 16,
    lat: -6.2088,
    lon: 106.8456,
  },
  {
    id: `${PREVIEW_DUA_ID_PREFIX}dua-03`,
    cityLabel: "Johannesburg",
    shard: "emea",
    category: "ummah",
    text: "O Most Merciful, bring peace, dignity, and relief to every struggling community across the earth tonight.",
    ameenCount: 11,
    minutesAgo: 23,
    lat: -26.2041,
    lon: 28.0473,
  },
  {
    id: `${PREVIEW_DUA_ID_PREFIX}dua-04`,
    cityLabel: "Toronto",
    shard: "americas",
    category: "guidance",
    text: "Ya Allah, steady my heart in this quiet hour and make my decisions clear, sincere, and upright.",
    ameenCount: 8,
    minutesAgo: 31,
    lat: 43.6532,
    lon: -79.3832,
  },
  {
    id: `${PREVIEW_DUA_ID_PREFIX}dua-05`,
    cityLabel: "Kuala Lumpur",
    shard: "apac",
    category: "gratitude",
    text: "Alhamdulillah for another night of breath and quiet remembrance; accept our small efforts.",
    ameenCount: 22,
    minutesAgo: 42,
    lat: 3.139,
    lon: 101.6869,
  },
  {
    id: `${PREVIEW_DUA_ID_PREFIX}dua-06`,
    cityLabel: "London",
    shard: "emea",
    category: "grief",
    text: "O Most Merciful, illuminate the grave of our loved one with light and comfort those who miss them.",
    ameenCount: 17,
    minutesAgo: 54,
    lat: 51.5072,
    lon: -0.1276,
  },
];

interface SyntheticBeaconSeed {
  readonly cityLabel: string;
  readonly shard: SyntheticBeacon["shard"];
  readonly lat: number;
  readonly lon: number;
  readonly activeCount: number;
}

const SYNTHETIC_BEACON_SEEDS: readonly SyntheticBeaconSeed[] = [
  { cityLabel: "Istanbul", shard: "emea", lat: 41.0082, lon: 28.9784, activeCount: 18 },
  { cityLabel: "Cairo", shard: "emea", lat: 30.0444, lon: 31.2357, activeCount: 24 },
  { cityLabel: "Johannesburg", shard: "emea", lat: -26.2041, lon: 28.0473, activeCount: 12 },
  { cityLabel: "London", shard: "emea", lat: 51.5072, lon: -0.1276, activeCount: 15 },
  { cityLabel: "Jakarta", shard: "apac", lat: -6.2088, lon: 106.8456, activeCount: 31 },
  { cityLabel: "Kuala Lumpur", shard: "apac", lat: 3.139, lon: 101.6869, activeCount: 19 },
  { cityLabel: "Toronto", shard: "americas", lat: 43.6532, lon: -79.3832, activeCount: 14 },
];

export function isPreviewDuaId(duaId: string): boolean {
  return duaId.startsWith(PREVIEW_DUA_ID_PREFIX);
}

export function createPreviewDuas(now: Date): readonly PreviewDuaCard[] {
  return PREVIEW_SAMPLE_SEEDS.map((seed) => {
    const createdMs = now.getTime() - seed.minutesAgo * 60_000;
    return {
      duaId: seed.id,
      shard: seed.shard,
      category: seed.category,
      text: seed.text,
      cityLabel: seed.cityLabel,
      ameenCount: seed.ameenCount,
      createdAt: new Date(createdMs).toISOString(),
      expiresAt: new Date(createdMs + 48 * 3_600_000).toISOString(),
      isSample: true,
      lat: seed.lat,
      lon: seed.lon,
    };
  });
}

export function buildSyntheticPreviewArc(
  stepIndex: number,
  selectedCity: CuratedCity,
  now: Date,
): GlobeRecentArc {
  const peers = SYNTHETIC_BEACON_SEEDS.filter(
    (seed) => seed.cityLabel.toLowerCase() !== selectedCity.name.toLowerCase(),
  );
  const idx = Math.abs(Math.floor(stepIndex));
  const peerA = peers[idx % peers.length] ?? SYNTHETIC_BEACON_SEEDS[0];
  const peerB = peers[(idx + 2) % peers.length] ?? SYNTHETIC_BEACON_SEEDS[1];
  const involvesUser = idx % 2 === 0;
  const type: GlobeRecentArc["type"] = idx % 3 === 0 ? "dua" : "ameen";

  if (involvesUser) {
    return {
      type,
      fromCity: peerA.cityLabel,
      fromLat: peerA.lat,
      fromLon: peerA.lon,
      toCity: selectedCity.name,
      toLat: selectedCity.lat,
      toLon: selectedCity.lon,
      ts: now.toISOString(),
    };
  }

  return {
    type,
    fromCity: peerA.cityLabel,
    fromLat: peerA.lat,
    fromLon: peerA.lon,
    toCity: peerB.cityLabel,
    toLat: peerB.lat,
    toLon: peerB.lon,
    ts: now.toISOString(),
  };
}

export function buildPreviewGlobeSnapshot(
  selectedCity: CuratedCity,
  now: Date,
): GlobePresenceSnapshot {
  const hasSelected = SYNTHETIC_BEACON_SEEDS.some(
    (seed) => seed.cityLabel.toLowerCase() === selectedCity.name.toLowerCase(),
  );
  const beacons: SyntheticBeacon[] = SYNTHETIC_BEACON_SEEDS.map((seed) => ({
    cityLabel: seed.cityLabel,
    shard: seed.shard,
    lat: seed.lat,
    lon: seed.lon,
    activeCount: seed.activeCount,
  }));

  if (!hasSelected) {
    beacons.unshift({
      cityLabel: selectedCity.name,
      shard: selectedCity.region,
      lat: selectedCity.lat,
      lon: selectedCity.lon,
      activeCount: 9,
    });
  }

  const recentArcs: GlobeRecentArc[] = [0, 1, 2, 3].map((step) =>
    buildSyntheticPreviewArc(step, selectedCity, new Date(now.getTime() - step * 12_000)),
  );
  const totalLightsAwake = beacons.reduce((sum, b) => sum + b.activeCount, 0);

  return {
    totalLightsAwake,
    activeCitiesCount: beacons.length,
    beacons,
    recentArcsCount: recentArcs.length,
    recentArcs,
    updatedAt: now.toISOString(),
  };
}

export function createInitialPreviewWatchState(now: Date): PreviewWatchState {
  return {
    cards: createPreviewDuas(now),
    ameenSentIds: {},
    syntheticArcs: [],
  };
}

export function recordPreviewAmeen(
  state: PreviewWatchState,
  duaId: string,
  watcherCity: CuratedCity,
  now: Date,
): PreviewAmeenResult {
  const target = state.cards.find((card) => card.duaId === duaId);
  if (target === undefined) {
    return {
      nextState: state,
      ameenCount: 0,
      alreadyRecorded: false,
      arc: null,
    };
  }

  if (state.ameenSentIds[duaId]) {
    return {
      nextState: state,
      ameenCount: target.ameenCount,
      alreadyRecorded: true,
      arc: null,
    };
  }

  const nextCount = target.ameenCount + 1;
  const arc: GlobeRecentArc = {
    type: "ameen",
    fromCity: watcherCity.name,
    fromLat: watcherCity.lat,
    fromLon: watcherCity.lon,
    toCity: target.cityLabel,
    toLat: target.lat,
    toLon: target.lon,
    ts: now.toISOString(),
  };

  return {
    nextState: {
      cards: state.cards.map((card) =>
        card.duaId === duaId ? { ...card, ameenCount: nextCount } : card,
      ),
      ameenSentIds: { ...state.ameenSentIds, [duaId]: true },
      syntheticArcs: [arc, ...state.syntheticArcs].slice(0, 12),
    },
    ameenCount: nextCount,
    alreadyRecorded: false,
    arc,
  };
}

export function dismissPreviewCard(state: PreviewWatchState, duaId: string): PreviewWatchState {
  return {
    ...state,
    cards: state.cards.filter((card) => card.duaId !== duaId),
  };
}
