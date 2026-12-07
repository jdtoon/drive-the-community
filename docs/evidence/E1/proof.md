# Verification Proof — `E1` (Issue #15)

- **Issue:** [#15](https://github.com/jdtoon/drive-the-community/issues/15) — `[E1] Build @final-third/solar-math pure functional astronomy & .ics package`
- **Package:** `@final-third/solar-math@0.1.0` (`packages/solar-math/`)
- **Branch:** `feat/e1-solar-math`
- **Environment:** Local workspace (`Node.js`, `Vitest v3.1.4`, `TypeScript 5.8.3`, `Biome 2.4.15`)
- **Dependencies:** Zero runtime dependencies (`package.json` has no `dependencies`), zero network/storage I/O, zero `Date.now()`, zero parameterless `new Date()`, zero `Math.random()`.

---

## 1. Golden City × Solstice Matrix (12 Cases)

Reference baseline computed independently using Jean Meeus Ch. 25 / USNO low-precision solar coordinates (`-0.833°` apparent sunset/sunrise, `-18°` astronomical twilight Fajr; `1/7`th-of-night fallback where continuous astronomical twilight prevents `-18°` solar depression).

| City | Solstice | Maghrib UTC | Last-Third Start UTC | Fajr UTC | Δ Maghrib (min) | Δ Last-Third (min) | Δ Fajr (min) | High-Lat Fallback |
|---|---|---|---|---|---|---|---|---|
| Johannesburg (`-26.2041, 28.0473`) | `2026-12-21` | `2026-12-21T16:59:25Z` | `2026-12-21T22:47:44Z` | `2026-12-22T01:41:53Z` | `+0.02` | `+0.01` | `0.00` | `false` |
| Johannesburg (`-26.2041, 28.0473`) | `2026-06-21` | `2026-06-21T15:24:31Z` | `2026-06-21T23:29:49Z` | `2026-06-22T03:32:28Z` | `-0.01` | `0.00` | `0.00` | `false` |
| Makkah (`21.4225, 39.8262`) | `2026-12-21` | `2026-12-21T14:43:36Z` | `2026-12-21T22:37:46Z` | `2026-12-22T02:34:51Z` | `+0.01` | `+0.02` | `+0.02` | `false` |
| Makkah (`21.4225, 39.8262`) | `2026-06-21` | `2026-06-21T16:05:41Z` | `2026-06-21T22:11:18Z` | `2026-06-22T01:14:06Z` | `0.00` | `-0.01` | `-0.01` | `false` |
| London (`51.5074, -0.1278`) | `2026-12-21` | `2026-12-21T15:53:25Z` | `2026-12-22T01:17:43Z` | `2026-12-22T05:59:52Z` | `0.00` | `+0.02` | `+0.03` | `false` |
| London (`51.5074, -0.1278`) | `2026-06-21` | `2026-06-21T20:21:34Z` | `2026-06-22T00:34:00Z` | `2026-06-22T02:40:12Z` | `+0.02` | `-0.01` | `-0.02` | `true` (1/7 night) |
| Jakarta (`-6.2088, 106.8456`) | `2026-12-21` | `2026-12-21T11:05:08Z` | `2026-12-21T17:55:05Z` | `2026-12-21T21:20:04Z` | `+0.02` | `+0.01` | `+0.01` | `false` |
| Jakarta (`-6.2088, 106.8456`) | `2026-06-21` | `2026-06-21T10:47:16Z` | `2026-06-21T18:06:53Z` | `2026-06-21T21:46:42Z` | `0.00` | `0.00` | `0.00` | `false` |
| Detroit (`42.3314, -83.0458`) | `2026-12-21` | `2026-12-21T22:02:44Z` | `2026-12-22T06:52:07Z` | `2026-12-22T11:16:49Z` | `0.00` | `+0.02` | `+0.02` | `false` |
| Detroit (`42.3314, -83.0458`) | `2026-06-21` | `2026-06-22T01:12:32Z` | `2026-06-22T05:31:36Z` | `2026-06-22T07:41:08Z` | `+0.01` | `-0.02` | `-0.03` | `false` |
| Oslo (`59.9139, 10.7522`) | `2026-12-21` | `2026-12-21T14:11:59Z` | `2026-12-22T00:25:58Z` | `2026-12-22T05:32:57Z` | `-0.02` | `+0.02` | `+0.03` | `false` |
| Oslo (`59.9139, 10.7522`) | `2026-06-21` | `2026-06-21T20:43:53Z` | `2026-06-21T23:41:04Z` | `2026-06-22T01:09:39Z` | `+0.04` | `-0.01` | `-0.03` | `true` (1/7 night) |

All 12 solstice cases remain within **`±0.04 minutes`** (`±2.4 seconds`, well inside the `±3 minutes` gate) with strictly ordered finite dates (`maghribUtc < finalThirdStartUtc < fajrUtc`) and zero `NaN` values.

---

## 2. Sample RFC 5545 `.ics` Fixture Output

Generated via `buildFinalThirdIcs("Johannesburg", window, "thl-jhb-2026-12-21")` (strict `\r\n` CRLF endings with trailing `\r\n`, UTC `DTSTAMP` derived purely from `window.maghribUtc`, `VALARM` with `TRIGGER:-PT15M`, and RFC 5545 escaping verified):

```ics
BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//The Final Third//Thuluth Solar Math//EN
CALSCALE:GREGORIAN
METHOD:PUBLISH
BEGIN:VEVENT
UID:thl-jhb-2026-12-21
DTSTAMP:20261221T165925Z
DTSTART:20261221T224744Z
DTEND:20261222T014153Z
SUMMARY:The Final Third — Johannesburg
DESCRIPTION:Last Third of the Night watch window for Johannesburg.
BEGIN:VALARM
ACTION:DISPLAY
TRIGGER:-PT15M
DESCRIPTION:The Final Third begins in 15 minutes (Johannesburg).
END:VALARM
END:VEVENT
END:VCALENDAR
```

---

## 3. Automated Test & Gate Summary

- **Vitest Suite (`pnpm --filter @final-third/solar-math test`):**
  - `tests/night-window.test.ts`: **17 passed** (12 Golden City × Solstice matrix cases, 03:00 local post-midnight active night resolution, pre-Maghrib & exact `finalThirdStartUtc` & post-Fajr boundary transitions, polar circle `78.2232°N` midnight sun & polar night fallback, `±180°` longitude wrap, positive/negative `fajrAngle` normalization, `RangeError` input validation)
  - `tests/band-and-ics.test.ts`: **6 passed** (`computeActiveFinalThirdBand` 25-point curve geometry, eastward `westLon -> eastLon` orientation, antimeridian wrap, cross-verification against `computeNightWindow`, `RangeError` validation, `buildFinalThirdIcs` CRLF/UTC/`VALARM`/escaping)
  - `tests/cities-and-purity.test.ts`: **3 passed** (`CURATED_WORLD_CITIES` 48 cities matching ADR-002 longitude shard regions, `guessCityFromTimezone` exact + prefix + unknown/empty fallbacks, static source purity scan confirming zero `Date.now()`, parameterless `new Date()`, `Math.random()`, or runtime dependencies)
  - **Total:** `3` test files, **`26 passed (26)`**
- **Full Repo Verification (`pnpm check:all && pnpm build`):**
  - `check:version-drift`, `check:wiki-links`, `check:bloat`, `lint` (Biome), `typecheck`, `test`, and `build` all green.
