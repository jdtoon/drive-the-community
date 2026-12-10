# V4 Usability & Pre-Release Polish Summary (`v1.0.0-rc.1`)

- **Issue:** `#32` (`V4`)
- **Date:** 2026-12-10
- **Environment Audited:** Staging (`final-third-launch-staging`, `final-third-public-pwa-staging`, `final-third-public-gw-staging`)

## Top Friction Items Identified & Resolved

1. **Quran Foundation API Live Integration (`services/content-service`):**
   - **Finding:** `services/content-service/src/adapters/quran-foundation.ts` requested `translations=131`, which `api.quran.com/api/v4` omits on unauthenticated public requests, causing Zod schema validation to fail and silently fall back to `bundled_fallback`.
   - **Fix:** Switched to `translations=20` (Saheeh International — empirically verified live HTTP 200 with Uthmani Arabic, English translation, and Mishary Alafasy audio URLs on `verses.quran.com`) and exposed `audioUrl` across curated Quran passages.
2. **3D Celestial Globe Visual Depth (`apps/public-pwa/src/lib/globe/renderer.ts`):**
   - **Finding:** Globe appeared flat without spherical shading or ambient starfield context.
   - **Fix:** Added deterministic outer starfield (zero `Math.random()`, zero raw hex) and 3D spherical limb-darkening vignette for authentic depth while keeping `renderer.ts` under the 600-line ceiling.
3. **Launch Site Visual Craft & Production Promotion (`apps/launch-site`, `.github/workflows/promote-production.yml`):**
   - **Finding:** Launch site hero was text-only and needed a live visual centerpiece; production launch site (`final-third-launch.drivethecommunity.workers.dev`) had not yet been promoted.
   - **Fix:** Added a live 3D orthographic celestial globe preview (`hero-globe.ts`, zero external deps, `prefers-reduced-motion` compliant), a live Final Third meridian status pill, and added `final-third-launch` to the `Promote Production` workflow summary.
