import { DEFAULT_FAJR_ANGLE_DEG, MAGHRIB_ALTITUDE_DEG } from "./types.js";

export const MS_PER_MINUTE = 60_000;
export const MS_PER_HOUR = 3_600_000;
export const MS_PER_DAY = 86_400_000;

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const JULIAN_UNIX_EPOCH = 2_440_587.5;
const J2000_JULIAN_DAY = 2_451_545.0;
const DAYS_PER_JULIAN_CENTURY = 36_525.0;

const MIN_CLAMPED_LAT = -89.9;
const MAX_CLAMPED_LAT = 89.9;
const MIN_FAJR_ANGLE = -45;
const MAX_FAJR_ANGLE = -1;
const POLAR_HALF_NIGHT_HOURS = 3;

export interface SolarPosition {
  readonly declRad: number;
  readonly eqTimeMin: number;
}

export interface CandidateNightBounds {
  readonly maghribMs: number;
  readonly fajrMs: number;
  readonly isHighLatitudeFallback: boolean;
}

export function normalizeLon(lon: number): number {
  const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
  if (wrapped === 0) return 0;
  if (wrapped === -180 && lon > 0 && Math.round(lon / 180) % 2 !== 0) {
    return 180;
  }
  return wrapped;
}

export function validateAndNormalizeCoords(
  lat: number,
  lon: number,
): { readonly lat: number; readonly lon: number } {
  if (!Number.isFinite(lat)) {
    throw new RangeError(`Invalid latitude: expected finite number, got ${String(lat)}`);
  }
  if (!Number.isFinite(lon)) {
    throw new RangeError(`Invalid longitude: expected finite number, got ${String(lon)}`);
  }
  const clampedLat = Math.max(MIN_CLAMPED_LAT, Math.min(MAX_CLAMPED_LAT, lat));
  return {
    lat: clampedLat,
    lon: normalizeLon(lon),
  };
}

export function validateNow(now: Date): number {
  const ms = now instanceof Date ? now.getTime() : Number.NaN;
  if (!Number.isFinite(ms)) {
    throw new RangeError("Invalid Date: now.getTime() must be finite");
  }
  return ms;
}

export function validateAndNormalizeFajrAngle(fajrAngle?: number): number {
  if (fajrAngle === undefined) {
    return DEFAULT_FAJR_ANGLE_DEG;
  }
  if (!Number.isFinite(fajrAngle)) {
    throw new RangeError(`Invalid fajrAngle: expected finite number, got ${String(fajrAngle)}`);
  }
  const normalized = fajrAngle > 0 ? -fajrAngle : fajrAngle;
  if (normalized < MIN_FAJR_ANGLE || normalized > MAX_FAJR_ANGLE) {
    throw new RangeError(
      `Invalid fajrAngle: normalized value ${normalized} is outside [${MIN_FAJR_ANGLE}, ${MAX_FAJR_ANGLE}]`,
    );
  }
  return normalized === 0 ? 0 : normalized;
}

export function toJulianDay(utcMs: number): number {
  return utcMs / MS_PER_DAY + JULIAN_UNIX_EPOCH;
}

export function toJulianCentury(jd: number): number {
  return (jd - J2000_JULIAN_DAY) / DAYS_PER_JULIAN_CENTURY;
}

function normalizeDeg360(deg: number): number {
  const mod = deg % 360;
  return mod < 0 ? mod + 360 : mod;
}

export function computeSolarPosition(utcMs: number): SolarPosition {
  const t = toJulianCentury(toJulianDay(utcMs));

  const l0Deg = normalizeDeg360(280.46646 + t * (36000.76983 + t * 0.0003032));
  const mDeg = 357.52911 + t * (35999.05029 - 0.0001537 * t);
  const mRad = mDeg * DEG_TO_RAD;

  const ecc = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);

  const eqCenterDeg =
    Math.sin(mRad) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    Math.sin(2 * mRad) * (0.019993 - 0.000101 * t) +
    Math.sin(3 * mRad) * 0.000289;

  const trueLongDeg = l0Deg + eqCenterDeg;
  const omegaRad = (125.04 - 1934.136 * t) * DEG_TO_RAD;
  const appLongRad = (trueLongDeg - 0.00569 - 0.00478 * Math.sin(omegaRad)) * DEG_TO_RAD;

  const meanObliqDeg = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60;
  const obliqCorrRad = (meanObliqDeg + 0.00256 * Math.cos(omegaRad)) * DEG_TO_RAD;

  const declRad = Math.asin(Math.sin(obliqCorrRad) * Math.sin(appLongRad));

  const y = Math.tan(obliqCorrRad / 2) ** 2;
  const l0Rad = l0Deg * DEG_TO_RAD;
  const eqTimeMin =
    4 *
    RAD_TO_DEG *
    (y * Math.sin(2 * l0Rad) -
      2 * ecc * Math.sin(mRad) +
      4 * ecc * y * Math.sin(mRad) * Math.cos(2 * l0Rad) -
      0.5 * y * y * Math.sin(4 * l0Rad) -
      1.25 * ecc * ecc * Math.sin(2 * mRad));

  return { declRad, eqTimeMin };
}

export function computeHourAngleCos(latDeg: number, declRad: number, altDeg: number): number {
  const latRad = latDeg * DEG_TO_RAD;
  const altRad = altDeg * DEG_TO_RAD;
  const denom = Math.cos(latRad) * Math.cos(declRad);
  if (Math.abs(denom) < 1e-12) {
    return Number.POSITIVE_INFINITY;
  }
  return (Math.sin(altRad) - Math.sin(latRad) * Math.sin(declRad)) / denom;
}

export function computeSolarNoonMs(dayStartUtcMs: number, lonDeg: number): number {
  let noonMs = dayStartUtcMs + (720 - 4 * lonDeg) * MS_PER_MINUTE;
  for (let i = 0; i < 3; i++) {
    const { eqTimeMin } = computeSolarPosition(noonMs);
    noonMs = dayStartUtcMs + (720 - 4 * lonDeg - eqTimeMin) * MS_PER_MINUTE;
  }
  return noonMs;
}

function computeSolarEventMs(
  dayStartUtcMs: number,
  lonDeg: number,
  latDeg: number,
  altDeg: number,
  direction: "morning" | "evening",
): number | null {
  const noonMs = computeSolarNoonMs(dayStartUtcMs, lonDeg);
  const sign = direction === "evening" ? 1 : -1;
  let eventMs = noonMs + sign * 6 * MS_PER_HOUR;

  for (let i = 0; i < 4; i++) {
    const { declRad, eqTimeMin } = computeSolarPosition(eventMs);
    const cosH0 = computeHourAngleCos(latDeg, declRad, altDeg);
    const clampedCos = Math.max(-1, Math.min(1, cosH0));
    const h0Deg = Math.acos(clampedCos) * RAD_TO_DEG;
    const noonMin = 720 - 4 * lonDeg - eqTimeMin;
    eventMs = dayStartUtcMs + (noonMin + sign * 4 * h0Deg) * MS_PER_MINUTE;
  }

  const { declRad, eqTimeMin } = computeSolarPosition(eventMs);
  const finalCosH0 = computeHourAngleCos(latDeg, declRad, altDeg);
  if (!Number.isFinite(finalCosH0) || finalCosH0 < -1 || finalCosH0 > 1) {
    return null;
  }
  const h0Deg = Math.acos(finalCosH0) * RAD_TO_DEG;
  const noonMin = 720 - 4 * lonDeg - eqTimeMin;
  return dayStartUtcMs + (noonMin + sign * 4 * h0Deg) * MS_PER_MINUTE;
}

export function computeNightBoundsForUtcDay(
  dayStartUtcMs: number,
  latDeg: number,
  lonDeg: number,
  fajrAngleDeg: number,
): CandidateNightBounds {
  const nextDayStartUtcMs = dayStartUtcMs + MS_PER_DAY;
  const maghribMs = computeSolarEventMs(
    dayStartUtcMs,
    lonDeg,
    latDeg,
    MAGHRIB_ALTITUDE_DEG,
    "evening",
  );
  const sunriseNextMs = computeSolarEventMs(
    nextDayStartUtcMs,
    lonDeg,
    latDeg,
    MAGHRIB_ALTITUDE_DEG,
    "morning",
  );

  if (maghribMs !== null && sunriseNextMs !== null && sunriseNextMs > maghribMs) {
    const fajrMs = computeSolarEventMs(nextDayStartUtcMs, lonDeg, latDeg, fajrAngleDeg, "morning");
    if (fajrMs !== null && fajrMs > maghribMs) {
      return {
        maghribMs,
        fajrMs,
        isHighLatitudeFallback: false,
      };
    }

    // High-latitude fallback: Islamic one-seventh of the legal night (Maghrib to next Sunrise)
    const legalNightMs = sunriseNextMs - maghribMs;
    return {
      maghribMs,
      fajrMs: sunriseNextMs - legalNightMs / 7,
      isHighLatitudeFallback: true,
    };
  }

  // Extreme polar fallback: symmetric 6h night centered at solar midnight between D and D+1
  const noonTodayMs = computeSolarNoonMs(dayStartUtcMs, lonDeg);
  const noonNextMs = computeSolarNoonMs(nextDayStartUtcMs, lonDeg);
  const solarMidnightMs = (noonTodayMs + noonNextMs) / 2;
  return {
    maghribMs: solarMidnightMs - POLAR_HALF_NIGHT_HOURS * MS_PER_HOUR,
    fajrMs: solarMidnightMs + POLAR_HALF_NIGHT_HOURS * MS_PER_HOUR,
    isHighLatitudeFallback: true,
  };
}
