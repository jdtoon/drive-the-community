# Verification Proof — `M3` (Issue #22)

- **Issue:** [#22](https://github.com/jdtoon/drive-the-community/issues/22) — `[M3] Private ops-pwa Moderation Inbox & Audit Viewer (Cloudflare Access + Cache-Control: no-store)`
- **Account Pinning:** Cloudflare Account `5732073e8e2929e69b8ee7b47b5734fb` (`compatibility_date: "2026-12-07"`, `observability.enabled: true`, `observability.logs.enabled: true`, `observability.traces.enabled: true`)
- **Packages & Workers:** `@final-third/ops-pwa@0.1.0` (`apps/ops-pwa`), `@final-third/ops-gateway@0.1.0` (`services/ops-gateway`), `@final-third/guardian-service@0.1.0` (`services/guardian-service`), `@final-third/rpc-types@0.1.0` (`packages/rpc-types`)
- **Branch:** `feat/m3-ops-pwa`
- **Date Verified:** 2026-12-08
- **Environment & Tooling:** Local `workerd` (`wrangler 4.114.0`) + D1 local state, Playwright Headless Chromium (`chromium-1255`), `Vitest v3.1.4`, `TypeScript 5.8.3`, `svelte-check`, `Biome 2.4.15`

> **Redaction Note:** Zero raw moderator emails, Access JWTs, or rejected dua plaintext are committed here. `MODERATOR_SUBJECTS` stores only SHA-256 digests (`sha256:...`), `/ops/api/session` masks subjects to `mod_<8hex>` / `aud_<8hex>`, and all walkthrough transcripts below use synthetic test fixtures.

---

## 1. Cloudflare Access Provisioning (Account `5732073e8e2929e69b8ee7b47b5734fb`)

Provisioned Cloudflare Zero Trust Access self-hosted applications exclusively on the isolated `ops-pwa` origins under `https://drivethecommunity.cloudflareaccess.com`:

- **Staging Access App:** `6e082233-f637-4764-808b-37b8b1150d0c` → `final-third-ops-pwa-staging.drivethecommunity.workers.dev`
- **Production Access App:** `2949be13-8619-420d-8172-da35fd6251ad` → `final-third-ops-pwa.drivethecommunity.workers.dev`
- **Reusable Access Policy:** `Allow Final Third Moderators` (`e7e09d48-212b-4e83-b874-540fbc794b6d`)
- **`services/ops-gateway/wrangler.jsonc` Binding Alignment:**
  - `env.staging` and `env.production` configure `ACCESS_ISSUER`, environment-pinned `ACCESS_AUD`, `ACCESS_JWKS_URL`, and `MODERATOR_SUBJECTS: "sha256:7565ed13613a81b0588020177fdef374f9f62c84d25c3fd082a9db21172fd6d4"` (zero raw email PII committed).
  - Top-level `local` env retains `ACCESS_AUD: ""` so unconfigured local instances fail closed with `401 Unauthorized`.

---

## 2. Canonical Workspace Verification & Dry-Run Deploy Plan

### 2.1 `pnpm check:all && pnpm build`
- **Result:** **PASS** (exit code `0`, duration `3m54s`)
- `pnpm check:version-drift`: `OK (all manifests pinned at v0.1.0)`
- `pnpm check:wiki-links`: `OK (22 markdown files verified)`
- `pnpm check:bloat`: `OK (191 source files <= 600 lines)`
- `pnpm check:raw-hex`: `OK (34 UI files, 0 raw hex or native dialogs)`
- `pnpm lint` (`biome check .`): `Checked 242 files in 1066ms. No fixes applied.`
- `pnpm typecheck`: All `14` workspace projects passed (`tsc --noEmit`, `svelte-check` `0` errors/`0` warnings, `wrangler types` regenerated cleanly)
- `pnpm build`: All `14` workspace projects built cleanly (`apps/ops-pwa` static assets + `service-worker.js`)

### 2.2 Staging Deploy Dry-Run (`deploy-env.mjs`)
```pwsh
$env:CLOUDFLARE_ACCOUNT_ID = "5732073e8e2929e69b8ee7b47b5734fb"
node ./scripts/deploy-env.mjs --env staging --dry-run
```
```text
Environment: staging
Account ID: 5732073e8e2929e69b8ee7b47b5734fb
Step 1 (Placeholders): check final-third-dua-staging, final-third-guardian-staging, final-third-night-hub-staging, final-third-content-staging via Cloudflare API
Step 2 (D1): directoryAudit, emea, apac, americas -> APPLY
Step 3 (Services): dua-service, guardian-service, night-hub-service -> DEPLOY
Step 4 (Gateways): public-gateway, ops-gateway -> DEPLOY
Step 5 (PWAs): public-pwa, ops-pwa -> BUILD & DEPLOY
```

---

## 3. Live `workerd` + Playwright Headless Chromium Walkthrough (`chromium-1255`)

### 3.1 Local Runtime Topology & Cleanup
- Verified local D1 migrations across `ft-directory-audit-staging`, `ft-dua-emea-staging`, `ft-dua-apac-staging`, and `ft-dua-americas-staging` (`--local --persist-to .wrangler/state`).
- Booted `dua-service` (`:18792`), `guardian-service` (`:18793`), `ops-gateway` (`:8788`, `DUA_SERVICE [connected]`, `GUARDIAN_SERVICE [connected]`) against an ephemeral local RS256 JWKS endpoint (`http://127.0.0.1:18999/certs`), fronted same-origin by `ops-pwa` `vite preview --host 127.0.0.1 --port 4174` proxying `/ops/api/*`.
- Removed transient `.dev.vars` and scratch Playwright runner immediately after walkthrough completion.

### 3.2 Auth, RBAC, Headers & Cache Isolation Checks
- **Unauthenticated `GET /ops/api/queue`:** `401 Unauthorized`, `Cache-Control: no-store, no-cache, must-revalidate, private`, `Vary: Cf-Access-Jwt-Assertion`.
- **Wrong-Audience RS256 JWT (`aud: "wrong-audience"`):** `401 Unauthorized`.
- **Forged RS256 JWT (unknown signing key):** `401 Unauthorized`.
- **Auditor RS256 JWT (`AUDITOR_SUBJECTS`):** `GET /ops/api/session` returned `200` (`role: "auditor"`), and mutating `POST /ops/api/queue/:id/decision` rejected with `403 Forbidden` + `Cache-Control: no-store`.
- **Unauthenticated Browser `AccessGate` (`390×844`):** Both `/inbox` and `/audit` rendered `HTTP 401 · UNAUTHORIZED` (`AccessGate`) with `0` leaked queue cards or audit table rows.

### 3.3 Moderator Browser Walkthrough, D1 Scrubbing & Audit Trail
- **Responsive Viewports & Tap Targets (`scrollWidth <= clientWidth`, `0` targets `< 44px`):**
  - `/inbox`: `320×568` (`0px` overflow), `390×844` (`0px` overflow), `1280×800` (`0px` overflow).
  - `/audit`: `320×568` (`0px` overflow), `390×844` (`0px` overflow), `1280×800` (`0px` overflow).
- **`prefers-reduced-motion: reduce`:** `--motion-duration-fast` resolved to `0s` and button `transition-duration` resolved to `0s, 0s, 0s, 0s`.
- **Modal Accessibility (`role="dialog"`):**
  - `Escape` closed `Approve to Night Watch` modal cleanly without mutating queue state.
  - `Remove & Scrub` modal kept keyboard focus trapped inside `[role="dialog"]` across `Tab` and `Shift+Tab`.
  - Submitting `Remove & Scrub` and `Approve to Night Watch` with reason notes (`>= 5` chars) emitted `aria-live="polite"` (`role="status"`) announcements and removed resolved cards from the pending inbox.
- **Local D1 Persistence & Scrubbing Verified:**
  - `moderation_queue` rows `gate1_q_remove_01` (`resolution: "remove"`) and `gate1_q_approve_02` (`resolution: "approve"`) updated to `status = "resolved"` and `preview_text = "[resolved]"`.
  - `duas` rows updated in `ft-dua-emea-staging` (`"removed"` / `"active"`).
- **Audit Viewer (`/audit`):** Rendered 24-Hour Guardrail Summary, regional controls, and immutable `remove` / `approve` audit events with 64-char `sha256` fingerprints and masked topbar identity (`MOD_4A7B8FF9`, zero plaintext or raw email).
- **Service Worker Cache Storage & Offline Isolation:**
  - After loading `/inbox`, `/audit`, and reloading `/inbox`, `caches.keys()` contained only `ft-ops-shell-1796736238774` (`60` static shell assets, **`0` `/ops/api/*` entries**).
  - Clicking `Sign Out & Purge Cache` (`ft-ops-signout`) cleared all caches (`caches.keys() === []`) and reset the view to `AccessGate`.
  - Under `context.setOffline(true)` at `390×844`, the app transitioned immediately to `OFFLINE · ZERO CACHE` (`Offline Blocked — Live Connection Required`) with `0` cached queue items.
- **Runtime Errors:** `0` `pageerror`, `0` unexpected `console.error`, `0` HTTP `>= 500` responses.

### 3.4 Redacted Screenshots (`docs/evidence/M3/`)
- `01-m3-320px-inbox.png` — Authenticated moderator inbox at `320×568` (`0px` horizontal overflow)
- `02-m3-390px-access-gate-401.png` — Unauthenticated `401` `AccessGate` at `390×844` (zero leaked rows)
- `03-m3-1280px-inbox-modal.png` — `Remove & Scrub` focus-trapped modal (`role="dialog"`) at `1280×800`
- `04-m3-1280px-audit.png` — 24h telemetry summary, shard controls & SHA-256 audit log at `1280×800`
- `05-m3-390px-offline-blocked.png` — Offline-blocked `AccessGate` (`OFFLINE · ZERO CACHE`) at `390×844`

---

## 4. Automated Vitest Suites & Workspace Totals

| Suite | Test File(s) | Result | Key Invariants Verified |
|---|---|---|---|
| `@final-third/ops-gateway` | `tests/ops-gateway.test.ts`, `tests/ops-gateway-challenger.test.ts` | **12 / 12 passed** | RS256 Access JWT verification (missing/empty-AUD/wrong-AUD/wrong-ISS/expired/bad-sig → `401`), multi-AUD, `MODERATOR_SUBJECTS` `sha256:` allowlist + fail-closed `"auditor"` → `403` on writes, `Cache-Control: no-store` + `Vary: Cf-Access-Jwt-Assertion` (preserving `Vary: Origin` on `OPTIONS`), `/ops/api/telemetry`, masked `/ops/api/session`, scrubbed logger |
| `@final-third/guardian-service` | `tests/guardian-service.test.ts` | **14 / 14 passed** | All 4 Adab paths, append-only `audit_events` triggers, `preview_text` scrubbing, `409` double-resolution idempotency guard, 24h telemetry aggregation with shard & window filters |
| `@final-third/ops-pwa` | `tests/ops-pwa.test.ts` | **8 / 8 passed** | Distinct manifest & origin isolation, `no-store` & `no-referrer` headers, SW `/ops/api/` bypass & `ft-ops-signout` purge, `opsClient` `no-store`/`401`/`403`/offline/`409` handling, zero `localStorage`/`sessionStorage`/`indexedDB`/raw hex |
| `@final-third/rpc-types` | `tests/rpc-contracts.test.ts` | **12 / 12 passed** | `telemetryCountsSchema`, `getTelemetrySummaryInputSchema`, `opsSessionResponseSchema`, static purity |

- **Workspace Totals (`pnpm test`):** `33` test files, **`323 passed (323)`**
- **Full Gate (`pnpm check:all && pnpm build`):** **PASS** (exit code `0`)
