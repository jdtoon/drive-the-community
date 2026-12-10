# Changelog

All notable changes to **Thuluth** (*ثلث*) are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.2] - 2026-12-10

### Changed
- **Launch Site Substance (`apps/launch-site`):** Kept the restrained Thuluth aesthetic while adding clear, plain-language explanation of what Thuluth does ("How a night unfolds": Make dua, Say Ameen, Sit in Qiyam) and its three privacy & care commitments (No accounts ever, Protected with adab, Real human care).
- **Public Repository Audit:** Verified zero leaked secrets, tokens, keys, `.env` files, or unredacted user PII across all tracked files and Git history after opening `jdtoon/drive-the-community` publicly for BuildGood judging.

## [1.0.1] - 2026-12-10

### Summary
Final frozen BuildGood 2026 submission release of **Thuluth** (*ثلث — The last third of the night*) on Cloudflare Account `5732073e8e2929e69b8ee7b47b5734fb`.

### Changed
- **Name & Branding (`P6`):** Renamed the visible product to **Thuluth** (*ثلث*) with motto *"The last third of the night"*. Worker URLs and `@final-third/*` workspace packages remain stable.
- **3D Night-Shadow Globe (`P6`):** Replaced the hard-edged north–south twilight band with a physically grounded night shadow and soft pre-dawn glow over the last third of the night, shared across `apps/public-pwa` and `apps/launch-site` via `@final-third/globe` (`packages/globe`).
- **Editorial Copy & UI Declutter (`D4`):** Simplified the launch site and all 7 Public PWA screens to calm, plain wording with zero walls of text or corporate jargon while preserving WCAG AA contrast and safety-critical clarity.
- **Demo Video Voiceover (`V5`):** Produced Product Owner-approved `3m 29s` (`209.13s` <= `4:00`) `1920×1080` documentary demo video (Option 2: `en-US-ChristopherNeural` + `ar-AE-HamdanNeural` native Arabic pronunciation) recorded against live post-`P6`/`D4` Production.

## [1.0.0] - 2026-12-10

### Summary
First production release of **Thuluth** (*ثلث*) for BuildGood 2026 (Ramadan Global Buildathon · Social Good Track), frozen ahead of the Monday 14 December 2026 06:59 SAST deadline on Cloudflare Account `5732073e8e2929e69b8ee7b47b5734fb`.

### Released Capabilities
- **100% Accountless Public PWA (`apps/public-pwa`):** Interactive 60fps 3D orthographic Celestial World Globe with deterministic starfield, 3D spherical limb shading, real-time curved Last-Third golden twilight meridian band (`@final-third/solar-math`), pulsing coarse-city beacons, elevated Dua/Ameen comet arcs, Daytime & 3 AM Adaptive Horizon Sheets, RFC 5545 `.ics` export, Private Dua Composer with all 4 AI Adab Guardian states, Night Watch single-card Ameen Deck, My Private Duas Drawer (SHA-256 on-device receipt tokens + hard-delete), Quiet Qiyam Companion (live Quran Foundation API verses/audio + Prophetic night duas + optional LaunchGood closing card), Zero-PII 9:16 Share Card, installable offline PWA shell, and isolated Judge Preview Mode (`?preview=3am`).
- **Launch Site (`apps/launch-site`):** Live 3D celestial globe hero preview, real-time Final Third meridian banner, OG/Twitter preview metadata, and direct Production links.
- **AI Adab & Safety Guardian + Private Ops PWA (`services/guardian-service`, `apps/ops-pwa`, `services/ops-gateway`):** Two-layer moderation (`@final-third/adab-rules` deterministic PII/links/spam/crisis pre-filter + Cloudflare Workers AI JSON classifier), zero plaintext retention on soft-rejected or crisis-intercepted submissions, append-only D1 audit trail, Cloudflare Access JWT (`aud` + `iss` + JWKS) enforcement, strict `Cache-Control: no-store`, per-region slow-mode/pause emergency controls, and read-only Judge Audit Showcase (`/showcase`).
- **Horizontally Sharded 100% Cloudflare Runtime (`services/dua-service`, `services/night-hub-service`, `services/content-service`, `services/public-gateway`):** Three regional D1 shards (`emea`, `apac`, `americas`) plus `directory-audit-db`, three regional SQLite Durable Objects (`hub-emea`, `hub-apac`, `hub-americas`) with WebSocket Hibernation, R2 content caching with offline fallbacks, typed `WorkerEntrypoint` service-binding RPC, and verified Worker rollback & D1 Time Travel recovery drills.

## [1.0.0-rc.1] - 2026-12-10

### Added
- **3D Celestial Globe & Public PWA (`apps/public-pwa`):** Orthographic 60fps Canvas globe with deterministic starfield, 3D spherical limb-darkening, live Last-Third meridian band, pulsing city beacons, elevated Dua/Ameen comet arcs, Daytime & 3 AM Adaptive Horizon Sheets, Private Dua Composer with all 4 AI Adab Guardian states, Night Watch Ameen Deck, My Private Duas Drawer, Quiet Qiyam Companion, Zero-PII 9:16 Share Card, and offline PWA shell.
- **Launch Site (`apps/launch-site`):** Live 3D celestial globe hero preview, real-time Final Third meridian banner, OG/Twitter preview card, and environment-aware links for staging and production.
- **Private Ops PWA & Gateways (`apps/ops-pwa`, `services/public-gateway`, `services/ops-gateway`):** Cloudflare Access JWT verification (`aud` + `iss` + JWKS), `Cache-Control: no-store`, Moderation Inbox, emergency region slow-mode/pause controls, and Read-Only Judge Audit Showcase.
- **Sharded Cloudflare Backend (`services/dua-service`, `services/guardian-service`, `services/night-hub-service`, `services/content-service`):** 3 regional D1 shards (`emea`, `apac`, `americas`), 3 regional SQLite Durable Objects with WebSocket Hibernation, Workers AI Adab classifier with zero-plaintext rejection retention, and live Quran Foundation API (`translations=20`, Uthmani Arabic + Saheeh International + Mishary Alafasy audio) & LaunchGood adapters with R2 caching.
- **Verification & Release (`V1`–`V4`):** Full Playwright MCP staging walks (`320px`, `390px`, `1280px`), adversarial safety/Ops proof, accessibility & offline verification, usability polish, and production promotion readiness.

## [0.1.0] - 2026-12-07

### Added
- Initialized private trunk repository `jdtoon/drive-the-community` for BuildGood 2026 (Social Good track).
- Bootstrapped `pnpm` workspace (`packages/`, `services/`, `apps/`), strict `tsconfig.base.json`, Biome linter/formatter, and static gates (`check:version-drift`, `check:wiki-links`, `check:bloat`).
- Added canonical documentation in `wiki/`, fresh-session `README.md`, `AGENTS.md`, and 3 operational repo skills (`.agents/skills/`).
- Configured GitHub Actions CI, staging deployment pipeline, and manual pinned-SHA production promotion workflow (without Dependabot).
- Created the complete 32-issue categorised GitHub backlog (`F1`–`V4`) covering repo bootstrap through design craft, Cloudflare sharded infrastructure, AI Adab Guardian, interactive 3D globe PWAs, Playwright MCP verification, and BuildGood submission freeze.
