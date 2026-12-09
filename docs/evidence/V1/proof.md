# Evidence Proof — `V1` (#29)

- **Issue:** [#29](https://github.com/jdtoon/drive-the-community/issues/29) — Playwright MCP walkthrough — full Public PWA end-to-end journey across 320px, 390px & desktop in staging
- **Environment:** Live Cloudflare Staging (`https://final-third-public-pwa-staging.drivethecommunity.workers.dev`, Account `5732073e8e2929e69b8ee7b47b5734fb`)
- **Tested Staging Commit SHA:** `db7df85` (`Deploy Staging` run `48344625393`)
- **Branch:** `verify/v1-public-pwa-staging`
- **Release / Version:** `v0.1.0`

## End-to-End Walkthrough Summary
- **Console errors / warnings:** `0` errors, `0` warnings across the entire session
- **Uncaught page errors:** `0`
- **Horizontal overflow (`scrollWidth > clientWidth`):** `0px` across all 6 routes (`/`, `/compose`, `/watch`, `/my-duas`, `/qiyam`, `/share`) at `320×568`, `390×844`, and `1280×800`
- **Live Staging API Trace (`390×844` full journey):**
  1. **Home 3D Globe (`/`):** `GET /api/globe/snapshot => 200`; verified Daytime Watch horizon sheet, local Final Third window (`00:42 – 03:38` Johannesburg), and RFC 5545 `.ics` export (`final-third-johannesburg.ics` downloaded).
  2. **Private Dua Composer (`/compose`):** Selected `Guidance` category, submitted sincere anonymous dua (`POST /api/duas => 201`), verified `AI ADAB GUARDIAN · APPROVED` state ("Your dua is rising."), globe comet arc, and on-device private receipt saved.
  3. **Night Watch Ameen Deck (`/watch`):** `GET /api/watch?shard=emea&limit=20 => 200`; tapped `Say Ameen` (`POST /api/duas/emea_8603adda-c730-4958-92c2-b288eae623d3/ameen => 200`), verified `1 quiet Ameen tonight`, `And for you the same. وَلَكَ بِمِثْلٍ` `aria-live` confirmation, and discreet Flag modal open/close (`Escape`).
  4. **My Private Duas (`/my-duas`):** `POST /api/my-duas/lookup => 200`; verified live Ameen count (`1 Ameen`, `1 city reached`, `Johannesburg`), redacted receipt ID (`thl_emea_••••2309`), `Copy Receipt Link`, `Share Card` link (`/share?ameens=1&city=Johannesburg`), and permanent hard-delete (`DELETE /api/duas/emea_8603adda-c730-4958-92c2-b288eae623d3 => 200`).
  5. **Zero-PII 9:16 Share Card (`/share`):** Verified zero user dua text / zero PII preview and downloaded `1080×1920` PNG (`final-third-night-card-2026-12-09.png`).
  6. **Quiet Qiyam Companion (`/qiyam`):** `GET /api/qiyam/content => 200`; verified Astrolabe Fajr progress arc, `Night Verses` & `Prophetic Night Duas` tabs, and optional LaunchGood closing link (`https://www.launchgood.com/discover`).

## Captured Redacted Screenshots
- [home-390.png](./home-390.png) — Home 3D Globe & Horizon Sheet at `390×844`
- [compose-390.png](./compose-390.png) — Private Dua Composer at `390×844`
- [compose-approved-390.png](./compose-approved-390.png) — AI Adab Guardian Approved + Globe Comet at `390×844`
- [watch-390.png](./watch-390.png) — Night Watch Single-Card Ameen Deck at `390×844`
- [my-duas-390.png](./my-duas-390.png) — My Private Duas (redacted receipt, live Ameen count) at `390×844`
- [share-390.png](./share-390.png) — Zero-PII 9:16 Share Card at `390×844`
- [qiyam-390.png](./qiyam-390.png) — Quiet Qiyam Companion at `390×844`
- [home-320.png](./home-320.png) — Home 3D Globe at `320×568`
- [qiyam-320.png](./qiyam-320.png) — Quiet Qiyam Companion at `320×568`
- [home-1280.png](./home-1280.png) — Home 3D Globe at `1280×800`
- [watch-1280.png](./watch-1280.png) — Night Watch Ameen Deck at `1280×800`
- [qiyam-1280.png](./qiyam-1280.png) — Quiet Qiyam Companion at `1280×800`
