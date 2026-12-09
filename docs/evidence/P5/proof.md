# Evidence Proof — `P5` (#28)

- **Issue:** [#28](https://github.com/jdtoon/drive-the-community/issues/28) — Build Quiet Qiyam Companion (Screen 06), Zero-PII 9:16 Share Card (Screen 07) & installable offline PWA shell
- **Environment:** Local production preview (`vite preview --port 4173`) + Playwright MCP Chromium (`320×568`, `390×844`, `1280×800`) + Vitest
- **Branch:** `feat/p5-qiyam-share-offline`
- **Release / Version:** `v0.1.0`

## Automated Verification
- `pnpm check:all` — **PASS** (`check:version-drift`, `check:wiki-links`, `check:bloat`, `check:raw-hex`, `biome check`, `typecheck`, `vitest` including `qiyam.test.ts` and `render-night-card.test.ts`)
- `pnpm build` — **PASS** (`apps/public-pwa` static bundle + service worker built cleanly)

## Playwright MCP Walkthrough Summary
- **Uncaught page errors:** `0`
- **Horizontal overflow (`scrollWidth > clientWidth`):** `0` across `320×568`, `390×844`, and `1280×800`
- **Screen 06 (`/qiyam`):**
  - Astrolabe Fajr progress arc (`FajrArcPanel.svelte`) driven by `@final-third/solar-math`.
  - Accessible `role="tablist"` / `role="tab"` switcher verified between **Night Verses** (10 bundled Quran passages with Uthmani Arabic + English translation + HTML5 audio controls) and **Prophetic Night Duas**.
  - Optional LaunchGood closing card (`CharityWhisper.svelte`) gracefully hidden when unavailable or offline.
- **Screen 07 (`/share` + link from `/my-duas`):**
  - Rendered crisp `1080×1920` (9:16) HTML5 Canvas card using `@final-third/design-tokens` (`SHARE_CARD_TOKENS`, `DIRECTION_B_PALETTE`, `GLOBE_TOKENS`, `TYPOGRAPHY_TOKENS`) with zero raw hex.
  - Verified strictly zero user dua text or personal identifiers.
  - Clicked `Download PNG (1080×1920)` and captured exported `final-third-night-card-2026-12-09.png` (`docs/evidence/P5/exported-night-card-9x16.png`).
- **Installable Offline PWA:**
  - Verified `manifest.webmanifest`: `display: "standalone"`, `theme_color: "#050507"`, icons `192x192:any`, `512x512:any`, `512x512:maskable`, `any:any`.
  - Verified active Service Worker (`ft-public-shell-*`) precaching app shell, self-hosted fonts, and bundled offline Qiyam passages.
  - Set browser offline (`context.setOffline(true)`), reloaded `/qiyam` and `/`: confirmed `Offline — using saved night verses` banner + Arabic passages on `/qiyam` and 3D globe canvas + `OFFLINE` badge on `/` with `0` uncaught errors.

## Captured Artifacts
- [qiyam-390.png](./qiyam-390.png) — Screen 06 Night Verses at `390×844`
- [qiyam-prophetic-320.png](./qiyam-prophetic-320.png) — Screen 06 Prophetic Night Duas at `320×568`
- [qiyam-1280.png](./qiyam-1280.png) — Screen 06 Desktop at `1280×800`
- [share-390.png](./share-390.png) — Screen 07 Zero-PII Share Card at `390×844`
- [share-1280.png](./share-1280.png) — Screen 07 Desktop at `1280×800`
- [exported-night-card-9x16.png](./exported-night-card-9x16.png) — Exported `1080×1920` Zero-PII 9:16 PNG
- [offline-qiyam-390.png](./offline-qiyam-390.png) — Offline reload of `/qiyam` at `390×844`
- [offline-globe-390.png](./offline-globe-390.png) — Offline reload of `/` (3D Globe) at `390×844`
