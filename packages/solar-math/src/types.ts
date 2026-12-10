export type ShardRegion = "emea" | "apac" | "americas";

export interface NightWindow {
  readonly maghribUtc: Date;
  readonly fajrUtc: Date;
  readonly finalThirdStartUtc: Date;
  readonly isInsideFinalThird: boolean;
  readonly minutesUntilStart: number;
  readonly minutesUntilFajr: number;
  readonly progressRatio: number;
  readonly isHighLatitudeFallback: boolean;
}

export interface ActiveBandPoint {
  readonly lat: number;
  readonly centerLon: number;
  readonly westLon: number;
  readonly eastLon: number;
}

export interface ActiveBandGeometry {
  readonly centerLon: number;
  readonly halfWidthDeg: number;
  /** Longitude where the sun is directly overhead. */
  readonly subsolarLon: number;
  /** Latitude where the sun is directly overhead. */
  readonly subsolarLat: number;
  readonly meridianCurve: readonly ActiveBandPoint[];
}

export interface CuratedCity {
  readonly id: string;
  readonly name: string;
  readonly country: string;
  readonly lat: number;
  readonly lon: number;
  readonly timezone: string;
  readonly region: ShardRegion;
}

export const DEFAULT_FAJR_ANGLE_DEG = -18;
export const MAGHRIB_ALTITUDE_DEG = -0.833;
