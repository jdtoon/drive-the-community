# Verification Proof — `E4` (Issue #18)

- **Issue:** [#18](https://github.com/jdtoon/drive-the-community/issues/18) — `[E4] services/content-service — optional read-only Quran Foundation & LaunchGood API adapters with R2 cache & offline fallbacks`
- **Account Pinning:** Cloudflare Account `5732073e8e2929e69b8ee7b47b5734fb` (`compatibility_date: "2026-12-07"`, `workers_dev: false` across top-level, `env.staging`, and `env.production`, `observability.enabled: true`, `observability.logs.enabled: true`, `observability.traces.enabled: true`)
- **Service Package:** `@final-third/content-service@0.1.0` (`services/content-service`)
- **R2 Cache Buckets:** `CONTENT_CACHE` (`ft-content-cache-staging` in default & `env.staging`; `ft-content-cache-prod` in `env.production`)
- **Branch / Base Commit:** `feat/e4-content-service` (`a6a69d0`)
- **Date Verified:** 2026-12-08
- **Environment & Tooling:** Local `workerd` (`wrangler 4.114.0`), `Vitest v3.1.4`, `zod 4.6.7`, `TypeScript 5.8.3`, `Biome 2.4.15`

> **Redaction & Privacy Note:** `services/content-service` is strictly read-only and accountless — zero Quran ID, zero OAuth/API tokens, zero PayGood/payment handling, and zero user identifiers are ever persisted or logged.

---

## 1. `wrangler types`, TypeScript & Static Gates

`services/content-service/wrangler.jsonc` configures `CONTENT_CACHE` explicitly across top-level default, `env.staging`, and `env.production` with `workers_dev: false` and observability logs/traces enabled.

```pwsh
pnpm --filter @final-third/content-service run types
pnpm --filter @final-third/content-service run typecheck
```

```text
$ wrangler types && tsc --noEmit
 ⛅️ wrangler 4.114.0
───────────────────────────────────────────────
Generating project types...

interface __BaseEnv_Env {
  CONTENT_CACHE: R2Bucket;
}
declare namespace Cloudflare {
  interface GlobalProps {
    mainModule: typeof import("./src/index");
  }
  interface StagingEnv {
    CONTENT_CACHE: R2Bucket;
  }
  interface ProductionEnv {
    CONTENT_CACHE: R2Bucket;
  }
  interface Env extends __BaseEnv_Env {}
}
interface Env extends __BaseEnv_Env {}

Generating runtime types...
✨ Types written to worker-configuration.d.ts
```

- `pnpm check:version-drift`: `OK (all manifests pinned at v0.1.0)`
- `pnpm check:wiki-links`: `OK (22 markdown files verified)`
- `pnpm check:bloat`: `OK (199 source files <= 600 lines)`
- `pnpm check:raw-hex`: `OK (34 UI files, 0 raw hex or native dialogs)`
- `pnpm lint` (`biome check .`): `Checked 253 files in 1124ms. No fixes applied.`
- `pnpm typecheck`: All `15` workspace projects passed (`tsc --noEmit`, `svelte-check` `0` errors/`0` warnings, `wrangler types`)
- `pnpm build`: All `15` workspace projects built cleanly

---

## 2. Staging Deploy Orchestration Dry-Run (`deploy-env.mjs`)

```pwsh
$env:CLOUDFLARE_ACCOUNT_ID = "5732073e8e2929e69b8ee7b47b5734fb"
node ./scripts/deploy-env.mjs --env staging --dry-run
```

```text
[deploy-env] [dry-run] Environment: staging
[deploy-env] [dry-run] Account ID: 5732073e8e2929e69b8ee7b47b5734fb
[deploy-env] [dry-run] Step 1 (Placeholders): check final-third-dua-staging, final-third-guardian-staging, final-third-night-hub-staging, final-third-content-staging via Cloudflare API; deploy workers_dev=false stubs only if missing
[deploy-env] [dry-run] Step 2 (D1 directoryAudit): ft-directory-audit-staging -> APPLY
[deploy-env] [dry-run] Step 2 (D1 emea): ft-dua-emea-staging -> APPLY
[deploy-env] [dry-run] Step 2 (D1 apac): ft-dua-apac-staging -> APPLY
[deploy-env] [dry-run] Step 2 (D1 americas): ft-dua-americas-staging -> APPLY
[deploy-env] [dry-run] Step 3 (Service dua-service): DEPLOY
[deploy-env] [dry-run] Step 3 (Service guardian-service): DEPLOY
[deploy-env] [dry-run] Step 3 (Service night-hub-service): DEPLOY
[deploy-env] [dry-run] Step 3 (Service content-service): DEPLOY
[deploy-env] [dry-run] Step 4 (Gateway public-gateway / final-third-public-gw-staging): DEPLOY
[deploy-env] [dry-run] Step 4 (Gateway ops-gateway / final-third-ops-gw-staging): DEPLOY
[deploy-env] [dry-run] Step 5 (PWA public-pwa / final-third-public-pwa-staging): BUILD & DEPLOY
[deploy-env] [dry-run] Step 5 (PWA ops-pwa / final-third-ops-pwa-staging): BUILD & DEPLOY
[deploy-env] [dry-run] Step 6 (Health): verify https://final-third-public-gw-staging.drivethecommunity.workers.dev/health, https://final-third-ops-gw-staging.drivethecommunity.workers.dev/health, and 401+no-store on https://final-third-ops-gw-staging.drivethecommunity.workers.dev/ops/api/queue
```

---

## 3. Live Local `workerd` Verification (`content-service` + `public-gateway`)

Booted local `workerd` workers (`content-service` on `127.0.0.1:18789` with local R2 bucket `ft-content-cache-staging`, connected via service binding `env.CONTENT_SERVICE` to `public-gateway` on `127.0.0.1:18787`) and verified direct fail-closed HTTP rejection, `/api/qiyam/content` responses, `tab`/`limit` filtering, and upstream fallback safety:

```text
[DIRECT HTTP] GET http://127.0.0.1:18789/ -> 503 Service Unavailable
{"error":"Direct HTTP access to internal content-service is disabled.","code":"UPSTREAM_UNAVAILABLE"}

[GATEWAY] GET http://127.0.0.1:18787/api/qiyam/content (Call 1, 766ms) -> 200 OK
  passages.source: "bundled_fallback", passages.passages.length: 18 (e.g., quran-73-1-8 Al-Muzzammil 73:1–8)
  charityCard: {"title":"Seal the night with hidden charity","subtitle":"Optional Ramadan giving — opens LaunchGood directly with zero payment handling here.","campaignName":"Explore verified Ramadan campaigns on LaunchGood","url":"https://www.launchgood.com/discover","source":"fallback"}
  structured logs:
    {"service":"content-service","event":"qiyam_upstream_fallback","reason":"Quran Foundation schema mismatch for quran-73-1-8","usedStaleCache":false}
    {"service":"content-service","event":"charity_upstream_fallback","reason":"LaunchGood HTTP 403","usedStaleCache":false}

[GATEWAY] GET http://127.0.0.1:18787/api/qiyam/content (Call 2, 167ms) -> 200 OK
  passages.source: "bundled_fallback", passages.passages.length: 18, R2 ft-content-cache-staging clean ([], no fallback poisoning)

[GATEWAY] GET http://127.0.0.1:18787/api/qiyam/content?tab=quran&limit=2 (163ms) -> 200 OK
  passages.passages.length: 2 -> ["quran-73-1-8", "quran-25-63-64"] (kind: "quran")

[GATEWAY] GET http://127.0.0.1:18787/api/qiyam/content?tab=prophetic_duas&limit=2 (164ms) -> 200 OK
  passages.passages.length: 2 -> ["dua-tahajjud-praise", "dua-tahajjud-guidance"] (kind: "prophetic_dua")
```

*(Note: Unauthenticated `api.quran.com/api/v4` returned `text_uthmani` + `audio` without `translations`, and LaunchGood returned HTTP `403`, confirming `content-service` gracefully degrades to verified bundled fallbacks without throwing or poisoning R2.)*

---

## 4. Automated Vitest Suites & Workspace Totals

```pwsh
pnpm --filter @final-third/content-service test -- --reporter=verbose
```

| Suite | Test File | Result | Key Invariants Verified |
|---|---|---|---|
| `@final-third/content-service` (`Core & Caching`) | `tests/content-service.test.ts` | **9 / 9 passed** | Fail-closed `503 UPSTREAM_UNAVAILABLE` on direct HTTP `fetch()`; fresh R2 hit (`source: "r2_cache"`, zero upstream fetch); live Quran Foundation fetch -> HTML strip -> R2 `put()` (`24h` TTL `86_400_000` ms); HTTP `500` & `TimeoutError` -> stale R2 fallback -> bundled curated fallback (`10` Quran + `8` Prophetic duas); R2 `get()`/`put()` exceptions & corrupt JSON resilience; `tab`/`limit` filtering & `VALIDATION_ERROR` on `limit: 0`; LaunchGood `1h` R2 cache (`3_600_000` ms), unsafe URL rejection & fallback card; static scan confirming zero Quran ID/PayGood/OAuth/auth/`Date.now()`/`Math.random()`/`new Date()` |
| `@final-third/content-service` (`Challenger Edge Cases`) | `tests/content-service-challenger.test.ts` | **5 / 5 passed** | Truncated R2 JSON, `object.text()` errors, schema-invalid R2 objects, expired R2 + `AbortError`; partial 1-of-10 Quran `500` failure + HTML/XSS tag stripping; `javascript:`/`data:`/`http:`/off-domain LaunchGood URL rejection falling through to valid second campaign; concurrent `getQiyamPassages` + `getOptionalCharityCard` under R2 `put()` rejection; full `@final-third/rpc-types` schema validation of all `18` curated passages & fallback charity card |

- **E4 Service Total (`services/content-service`):** `2` test files, **`14 passed (14)`** (`3.16s`)
- **Workspace Totals (`pnpm test`):** `35` test files, **`337 passed (337)`**
- **Full Gate (`pnpm check:all && pnpm build`):** **PASS** (exit code `0`)
