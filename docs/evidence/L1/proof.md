# Verification Proof — `L1` (#62): Isolated Launch / Marketing Site Worker (`apps/launch-site`)

- **Issue:** [#62](https://github.com/jdtoon/drive-the-community/issues/62)
- **Environment:** Cloudflare Staging (`5732073e8e2929e69b8ee7b47b5734fb`) — `https://final-third-launch-staging.drivethecommunity.workers.dev`
- **Deployed Worker Version ID:** `32f20d9f-7955-4087-a068-0672a43f7642`
- **Release:** `v0.1.0`
- **Date:** 2026-12-10

---

## 1. Live Staging Headers, OG/Twitter Metadata & Static Preview Image

- `GET https://final-third-launch-staging.drivethecommunity.workers.dev/` → `HTTP/1.1 200 OK`
  - `content-type: text/html`
  - `referrer-policy: no-referrer`
  - `x-content-type-options: nosniff`
  - `x-frame-options: DENY`
  - `content-security-policy: default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; script-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'`
- `GET https://final-third-launch-staging.drivethecommunity.workers.dev/og-preview.png` → `HTTP/1.1 200 OK`, `content-type: image/png` (1200×630 PNG, 94.6 KB)
- Verified Open Graph (`og:type`, `og:site_name`, `og:title`, `og:description`, `og:url`, `og:image`, `og:image:width`, `og:image:height`, `og:image:alt`), Twitter Card (`twitter:card=summary_large_image`, `twitter:title`, `twitter:description`, `twitter:image`), and `<link rel="canonical">` present in served HTML.

---

## 2. Playwright MCP Viewport & CTA Verification (`final-third-launch-staging`)

| Viewport | Horizontal Overflow | Min CTA Tap Target | Console Errors | Network Errors | Screenshot |
|---|---|---|---|---|---|
| `320×568` | `0px` | `44px` | `0` | `0` | [staging-320x568.png](./staging-320x568.png) |
| `390×844` | `0px` | `44px` | `0` | `0` | [staging-390x844.png](./staging-390x844.png) |
| `1280×800` | `0px` | `44px` | `0` | `0` | [staging-1280x800.png](./staging-1280x800.png) |

### Environment-Aware CTA Resolution on Staging
- `Open App` / `Open The Final Third` / `Public PWA` → `https://final-third-public-pwa-staging.drivethecommunity.workers.dev/` (`HTTP 200 OK`)
- `Try Preview 3 AM Watch` / `Launch Preview 3 AM Watch` → `https://final-third-public-pwa-staging.drivethecommunity.workers.dev/?preview=3am`
- `Open Read-Only Judge Audit Showcase` / `Judge Audit Showcase` → `https://final-third-ops-pwa-staging.drivethecommunity.workers.dev/showcase` (`HTTP 302 Found` to Cloudflare Access gate)
- Environment badge hydrated to `Staging · BuildGood 2026`.

---

## 3. Deploy/Rollback Orchestrator & Static Gates

- Registered `launchWorker` (`final-third-launch-staging` / `final-third-launch`) in `environments.json`.
- Wired `apps/launch-site` into `scripts/lib/deploy-env-helpers.mjs` (`buildDeployPlan` Step 5 Static Assets and `getAllEnvWorkerNames` for `scripts/rollback-env.mjs`).
- Added `apps/launch-site/src` to `scripts/check-raw-hex.mjs` (`0` raw hex literals, `0` native dialogs).
- `pnpm check:all && pnpm build` passed cleanly (including `check:version-drift`, `check:wiki-links`, `check:bloat`, `check:raw-hex`, Biome lint, TypeScript typecheck, Vitest suites, and full workspace build).
