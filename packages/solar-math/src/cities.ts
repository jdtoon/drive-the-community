import type { CuratedCity, ShardRegion } from "./types.js";

function shardForLon(lon: number): ShardRegion {
  if (lon < -30) return "americas";
  if (lon < 60) return "emea";
  return "apac";
}

function city(
  id: string,
  name: string,
  country: string,
  lat: number,
  lon: number,
  timezone: string,
): CuratedCity {
  return {
    id,
    name,
    country,
    lat,
    lon,
    timezone,
    region: shardForLon(lon),
  };
}

export const CURATED_WORLD_CITIES: readonly CuratedCity[] = [
  // EMEA
  city("johannesburg", "Johannesburg", "South Africa", -26.2041, 28.0473, "Africa/Johannesburg"),
  city("cape-town", "Cape Town", "South Africa", -33.9249, 18.4241, "Africa/Johannesburg"),
  city("durban", "Durban", "South Africa", -29.8587, 31.0218, "Africa/Johannesburg"),
  city("makkah", "Makkah", "Saudi Arabia", 21.4225, 39.8262, "Asia/Riyadh"),
  city("madinah", "Madinah", "Saudi Arabia", 24.5247, 39.5692, "Asia/Riyadh"),
  city("riyadh", "Riyadh", "Saudi Arabia", 24.7136, 46.6753, "Asia/Riyadh"),
  city("dubai", "Dubai", "United Arab Emirates", 25.2048, 55.2708, "Asia/Dubai"),
  city("doha", "Doha", "Qatar", 25.2854, 51.531, "Asia/Qatar"),
  city("kuwait-city", "Kuwait City", "Kuwait", 29.3759, 47.9774, "Asia/Kuwait"),
  city("amman", "Amman", "Jordan", 31.9454, 35.9284, "Asia/Amman"),
  city("baghdad", "Baghdad", "Iraq", 33.3152, 44.3661, "Asia/Baghdad"),
  city("cairo", "Cairo", "Egypt", 30.0444, 31.2357, "Africa/Cairo"),
  city("casablanca", "Casablanca", "Morocco", 33.5731, -7.5898, "Africa/Casablanca"),
  city("tunis", "Tunis", "Tunisia", 36.8065, 10.1815, "Africa/Tunis"),
  city("algiers", "Algiers", "Algeria", 36.7538, 3.0588, "Africa/Algiers"),
  city("istanbul", "Istanbul", "Turkey", 41.0082, 28.9784, "Europe/Istanbul"),
  city("ankara", "Ankara", "Turkey", 39.9334, 32.8597, "Europe/Istanbul"),
  city("london", "London", "United Kingdom", 51.5074, -0.1278, "Europe/London"),
  city("paris", "Paris", "France", 48.8566, 2.3522, "Europe/Paris"),
  city("berlin", "Berlin", "Germany", 52.52, 13.405, "Europe/Berlin"),
  city("amsterdam", "Amsterdam", "Netherlands", 52.3676, 4.9041, "Europe/Amsterdam"),
  city("madrid", "Madrid", "Spain", 40.4168, -3.7038, "Europe/Madrid"),
  city("oslo", "Oslo", "Norway", 59.9139, 10.7522, "Europe/Oslo"),
  city("stockholm", "Stockholm", "Sweden", 59.3293, 18.0686, "Europe/Stockholm"),
  city("lagos", "Lagos", "Nigeria", 6.5244, 3.3792, "Africa/Lagos"),
  city("nairobi", "Nairobi", "Kenya", -1.2921, 36.8219, "Africa/Nairobi"),

  // APAC
  city("karachi", "Karachi", "Pakistan", 24.8607, 67.0011, "Asia/Karachi"),
  city("lahore", "Lahore", "Pakistan", 31.5204, 74.3587, "Asia/Karachi"),
  city("islamabad", "Islamabad", "Pakistan", 33.6844, 73.0479, "Asia/Karachi"),
  city("dhaka", "Dhaka", "Bangladesh", 23.8103, 90.4125, "Asia/Dhaka"),
  city("mumbai", "Mumbai", "India", 19.076, 72.8777, "Asia/Kolkata"),
  city("delhi", "Delhi", "India", 28.6139, 77.209, "Asia/Kolkata"),
  city("kuala-lumpur", "Kuala Lumpur", "Malaysia", 3.139, 101.6869, "Asia/Kuala_Lumpur"),
  city("singapore", "Singapore", "Singapore", 1.3521, 103.8198, "Asia/Singapore"),
  city("jakarta", "Jakarta", "Indonesia", -6.2088, 106.8456, "Asia/Jakarta"),
  city("tokyo", "Tokyo", "Japan", 35.6762, 139.6503, "Asia/Tokyo"),
  city("seoul", "Seoul", "South Korea", 37.5665, 126.978, "Asia/Seoul"),
  city("sydney", "Sydney", "Australia", -33.8688, 151.2093, "Australia/Sydney"),
  city("melbourne", "Melbourne", "Australia", -37.8136, 144.9631, "Australia/Melbourne"),
  city("auckland", "Auckland", "New Zealand", -36.8485, 174.7633, "Pacific/Auckland"),

  // Americas
  city("detroit", "Detroit", "United States", 42.3314, -83.0458, "America/Detroit"),
  city("toronto", "Toronto", "Canada", 43.6532, -79.3832, "America/Toronto"),
  city("new-york", "New York", "United States", 40.7128, -74.006, "America/New_York"),
  city("chicago", "Chicago", "United States", 41.8781, -87.6298, "America/Chicago"),
  city("houston", "Houston", "United States", 29.7604, -95.3698, "America/Chicago"),
  city("los-angeles", "Los Angeles", "United States", 34.0522, -118.2437, "America/Los_Angeles"),
  city("sao-paulo", "Sao Paulo", "Brazil", -23.5505, -46.6333, "America/Sao_Paulo"),
  city(
    "buenos-aires",
    "Buenos Aires",
    "Argentina",
    -34.6037,
    -58.3816,
    "America/Argentina/Buenos_Aires",
  ),
];

const TIMEZONE_ALIASES: Readonly<Record<string, string>> = {
  "asia/calcutta": "Asia/Kolkata",
  "asia/saigon": "Asia/Jakarta",
  "europe/kiev": "Europe/Istanbul",
  "europe/kyiv": "Europe/Istanbul",
  "us/eastern": "America/New_York",
  "us/central": "America/Chicago",
  "us/pacific": "America/Los_Angeles",
  "america/montreal": "America/Toronto",
  "africa/harare": "Africa/Johannesburg",
};

const DEFAULT_FALLBACK_CITY = CURATED_WORLD_CITIES[3] ?? CURATED_WORLD_CITIES[0];

function findById(id: string): CuratedCity {
  const match = CURATED_WORLD_CITIES.find((c) => c.id === id);
  if (match !== undefined) return match;
  if (DEFAULT_FALLBACK_CITY === undefined) {
    throw new Error("Unreachable: CURATED_WORLD_CITIES is empty");
  }
  return DEFAULT_FALLBACK_CITY;
}

export function guessCityFromTimezone(tz: string): CuratedCity {
  const trimmed = tz.trim();
  if (trimmed.length === 0) {
    return findById("makkah");
  }

  const lower = trimmed.toLowerCase();
  const aliased = TIMEZONE_ALIASES[lower];
  const lookup = (aliased ?? trimmed).toLowerCase();

  const exact = CURATED_WORLD_CITIES.find((c) => c.timezone.toLowerCase() === lookup);
  if (exact !== undefined) {
    return exact;
  }

  if (lookup.startsWith("america/")) return findById("new-york");
  if (lookup.startsWith("europe/")) return findById("london");
  if (lookup.startsWith("africa/")) return findById("johannesburg");
  if (lookup.startsWith("australia/") || lookup.startsWith("pacific/")) return findById("sydney");
  if (lookup.startsWith("asia/")) return findById("makkah");

  return findById("makkah");
}
