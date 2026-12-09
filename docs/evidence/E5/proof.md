# Issue E5 (#19) Verification Proof — Isolated Judge Preview Mode

- **Issue:** [#19](https://github.com/jdtoon/drive-the-community/issues/19) `[E5] Build isolated Judge Preview Mode (Preview 3 AM Watch) with clearly badged synthetic globe activity`
- **Branch:** `feat/e5-judge-preview-mode`
- **Environment:** Local built preview (`apps/public-pwa` via `vite preview` on `127.0.0.1:4173`) + Vitest + Playwright MCP Chromium
- **Static & Unit Gates:** `pnpm check:all && pnpm build` exited `0` (all static gates, Biome, `svelte-check`, `wrangler types`, and all Vitest suites including `preview-mode.test.ts` passed)

## What Was Verified

1. **Unmistakable Top-Bar Banner & 1-Tap Exit:**
   - Toggling **Preview 3 AM Watch** on `/` activates the persistent top-bar banner `Preview Mode · Simulated 3 AM Watch` with a 1-tap `Exit Preview` button across both `/` (Globe) and `/watch` (Night Watch).
   - Clicking `Exit Preview` cleanly exits preview mode and restores real Daytime / Night Watch state.
2. **Synthetic Globe Activity & Cross-Continent Arcs (`/`):**
   - Globe centers on the selected city (`Johannesburg`), renders 7 synthetic city beacons (`133 lights awake across 7 cities`), and emits deterministic simulated Dua & Ameen comet arcs (`Sample · Quiet dua carried · Istanbul → Johannesburg`) without sending any messages to real Durable Objects.
3. **Isolated Night Watch Sample Deck & Zero DB Writes (`/watch`):**
   - Renders 6 clearly badged `Sample` duas (`preview-dua-01` through `preview-dua-06`) across `emea`, `apac`, and `americas` (`SAMPLE CARD 01 / 06 · ONE AT A TIME`, `Simulated · Zero DB writes`).
   - Tapping **Say Ameen** increments the local synthetic count (`14 → 15`), triggers the Ameen ripple and whisper (`And for you the same. / وَلَكَ بِمِثْلٍ`), and produces **0** network requests to `/api/watch`, `/api/duas/.../ameen`, or `/api/duas/.../flag`.
   - Defensive isolation guard in `sendAmeen` and `sendFlag` (`watch.ts`) blocks any `preview-` ID before `fetch` can ever be called (verified by Vitest).
4. **Responsive Layout Matrix (`0px` Horizontal Overflow):**
   - `1280×800` (Desktop Globe Preview): `scrollWidth = 1280`, `innerWidth = 1280`, `0px` overflow.
   - `390×844` (Mobile Night Watch Preview + Ameen Ripple): `scrollWidth = 390`, `innerWidth = 390`, `0px` overflow.
   - `320×568` (Narrow Mobile Night Watch Preview): `scrollWidth = 320`, `innerWidth = 320`, `0px` overflow.

## Redacted Screenshots

- `docs/evidence/E5/desktop-1280-preview-globe.png` — Desktop `1280×800` Globe with `Preview Mode · Simulated 3 AM Watch` top bar, `Exit Preview`, synthetic beacons (`133 lights awake across 7 cities`), and `Sample` arc whisper.
- `docs/evidence/E5/mobile-390-preview-watch-ameen.png` — Mobile `390×844` Night Watch `Sample` card after tapping **Say Ameen** with zero backend writes.
- `docs/evidence/E5/mobile-320-preview-watch.png` — Narrow mobile `320×568` Night Watch `Sample` card with `0px` horizontal overflow and reachable `Exit Preview` button.
