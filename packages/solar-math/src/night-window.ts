import {
  computeHourAngleCos,
  computeNightBoundsForUtcDay,
  computeSolarPosition,
  MS_PER_DAY,
  MS_PER_MINUTE,
  normalizeLon,
  validateAndNormalizeCoords,
  validateAndNormalizeFajrAngle,
  validateNow,
} from "./noaa.js";
import {
  type ActiveBandGeometry,
  type ActiveBandPoint,
  MAGHRIB_ALTITUDE_DEG,
  type NightWindow,
} from "./types.js";

const RAD_TO_DEG = 180 / Math.PI;
const BAND_MIN_LAT = -60;
const BAND_MAX_LAT = 60;
const BAND_LAT_STEP = 5;
const CANDIDATE_DAY_OFFSETS = [-2, -1, 0, 1] as const;

export function computeNightWindow(
  lat: number,
  lon: number,
  now: Date,
  fajrAngle?: number,
): NightWindow {
  const coords = validateAndNormalizeCoords(lat, lon);
  const nowMs = validateNow(now);
  const normalizedFajrAngle = validateAndNormalizeFajrAngle(fajrAngle);

  const utcDayStartMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const candidates = CANDIDATE_DAY_OFFSETS.map((offset) => {
    const raw = computeNightBoundsForUtcDay(
      utcDayStartMs + offset * MS_PER_DAY,
      coords.lat,
      coords.lon,
      normalizedFajrAngle,
    );
    return {
      maghribMs: Math.round(raw.maghribMs),
      fajrMs: Math.round(raw.fajrMs),
      isHighLatitudeFallback: raw.isHighLatitudeFallback,
    };
  });

  const active = candidates.find((c) => c.maghribMs <= nowMs && nowMs < c.fajrMs);
  const upcoming = candidates.find((c) => c.maghribMs > nowMs);
  const selected = active ?? upcoming ?? candidates[candidates.length - 1];
  if (selected === undefined) {
    throw new Error("Unreachable: candidate nights array is empty");
  }

  const nightDurationMs = selected.fajrMs - selected.maghribMs;
  const finalThirdStartMs = Math.round(selected.fajrMs - nightDurationMs / 3);
  const finalThirdDurationMs = selected.fajrMs - finalThirdStartMs;

  const maghribUtc = new Date(selected.maghribMs);
  const fajrUtc = new Date(selected.fajrMs);
  const finalThirdStartUtc = new Date(finalThirdStartMs);

  const isInsideFinalThird = nowMs >= finalThirdStartUtc.getTime() && nowMs < fajrUtc.getTime();
  const minutesUntilStart = isInsideFinalThird
    ? 0
    : Math.max(0, Math.round((finalThirdStartUtc.getTime() - nowMs) / MS_PER_MINUTE));
  const minutesUntilFajr = Math.max(0, Math.round((fajrUtc.getTime() - nowMs) / MS_PER_MINUTE));

  let progressRatio: number;
  if (nowMs < finalThirdStartUtc.getTime()) {
    progressRatio = 0;
  } else if (nowMs >= fajrUtc.getTime()) {
    progressRatio = 1;
  } else {
    progressRatio = Math.max(
      0,
      Math.min(1, (nowMs - finalThirdStartUtc.getTime()) / Math.max(1, finalThirdDurationMs)),
    );
  }

  return {
    maghribUtc,
    fajrUtc,
    finalThirdStartUtc,
    isInsideFinalThird,
    minutesUntilStart,
    minutesUntilFajr,
    progressRatio,
    isHighLatitudeFallback: selected.isHighLatitudeFallback,
  };
}

export function computeActiveFinalThirdBand(now: Date, fajrAngle?: number): ActiveBandGeometry {
  const nowMs = validateNow(now);
  const normalizedFajrAngle = validateAndNormalizeFajrAngle(fajrAngle);

  const { declRad, eqTimeMin } = computeSolarPosition(nowMs);
  const utcMinutes =
    now.getUTCHours() * 60 +
    now.getUTCMinutes() +
    now.getUTCSeconds() / 60 +
    now.getUTCMilliseconds() / MS_PER_MINUTE;

  const lonNoon = (720 - eqTimeMin - utcMinutes) / 4;
  const lonMidnight = normalizeLon(lonNoon + 180);

  const meridianCurve: ActiveBandPoint[] = [];
  let equatorPoint: ActiveBandPoint | undefined;

  for (let lat = BAND_MIN_LAT; lat <= BAND_MAX_LAT; lat += BAND_LAT_STEP) {
    const cosSunset = computeHourAngleCos(lat, declRad, MAGHRIB_ALTITUDE_DEG);
    const cosFajr = computeHourAngleCos(lat, declRad, normalizedFajrAngle);

    let startAfterMidnightDeg: number;
    let fajrAfterMidnightDeg: number;

    if (Number.isFinite(cosSunset) && cosSunset >= -1 && cosSunset <= 1) {
      const hSunsetDeg = Math.acos(cosSunset) * RAD_TO_DEG;
      const maghribBeforeMidnightDeg = 180 - hSunsetDeg;

      if (Number.isFinite(cosFajr) && cosFajr >= -1 && cosFajr <= 1) {
        const hFajrDeg = Math.acos(cosFajr) * RAD_TO_DEG;
        fajrAfterMidnightDeg = 180 - hFajrDeg;
      } else {
        const legalNightDeg = 2 * maghribBeforeMidnightDeg;
        fajrAfterMidnightDeg = maghribBeforeMidnightDeg - legalNightDeg / 7;
      }

      const nightSpanDeg = maghribBeforeMidnightDeg + fajrAfterMidnightDeg;
      startAfterMidnightDeg = fajrAfterMidnightDeg - nightSpanDeg / 3;
    } else {
      fajrAfterMidnightDeg = 45;
      startAfterMidnightDeg = 15;
    }

    const westLon = normalizeLon(lonMidnight + startAfterMidnightDeg);
    const eastLon = normalizeLon(lonMidnight + fajrAfterMidnightDeg);
    const deltaLon = (eastLon - westLon + 360) % 360;
    const halfWidthDeg = deltaLon / 2;
    const centerLon = normalizeLon(westLon + halfWidthDeg);

    const point: ActiveBandPoint = {
      lat,
      centerLon,
      westLon,
      eastLon,
    };
    meridianCurve.push(point);

    if (lat === 0) {
      equatorPoint = point;
    }
  }

  const refPoint = equatorPoint ?? meridianCurve[Math.floor(meridianCurve.length / 2)];
  if (refPoint === undefined) {
    throw new Error("Unreachable: meridianCurve is empty");
  }
  const refDeltaLon = (refPoint.eastLon - refPoint.westLon + 360) % 360;

  return {
    centerLon: refPoint.centerLon,
    halfWidthDeg: refDeltaLon / 2,
    subsolarLon: normalizeLon(lonNoon),
    subsolarLat: declRad * RAD_TO_DEG,
    meridianCurve,
  };
}
