# Verification Proof — `E2` (Issue #16)

- **Issue:** [#16](https://github.com/jdtoon/drive-the-community/issues/16) — `[E2] Build services/dua-service (D1 regional shards, single-shard RPC & receipt ops)`
- **Account Pinning:** Cloudflare Account `5732073e8e2929e69b8ee7b47b5734fb` (`compatibility_date: "2026-12-07"`, `workers_dev: false` across top-level, `env.staging`, and `env.production`, `observability.enabled: true`, `observability.logs.enabled: true`, `observability.traces.enabled: true`)
- **Service Package:** `@final-third/dua-service@0.1.0` (`services/dua-service`)
- **Branch:** `feat/e2-dua-service`
- **Date Verified:** 2026-12-08
- **Environment & Tooling:** Local `wrangler 4.114.0` D1 + Node `v26.3.0` (`node:sqlite` real SQLite D1 harness), `Vitest v3.1.4`, `zod 4.6.7`, `TypeScript 5.8.3`, `Biome 2.4.15`

> **Redaction Note:** All receipt tokens, hashed fingerprints, and test fixtures are synthetic and redacted. Local verification used local Wrangler D1 state (`.wrangler/state`) and non-routable local RPC stubs; no remote production data or credentials were accessed.

---

## 1. `wrangler types` & TypeScript Verification

`services/dua-service/wrangler.jsonc` validates cleanly across local dev, `env.staging`, and `env.production`, generating `services/dua-service/worker-configuration.d.ts`:

```pwsh
pnpm --filter @final-third/dua-service run types
pnpm --filter @final-third/dua-service run typecheck
```

```text
$ wrangler types
 ⛅️ wrangler 4.114.0
───────────────────────────────────────────────
Generating project types...
interface __BaseEnv_Env {
  SHARD_EMEA: D1Database;
  SHARD_APAC: D1Database;
  SHARD_AMERICAS: D1Database;
}
✨ Types written to worker-configuration.d.ts
```

- `pnpm --filter @final-third/dua-service typecheck`: **PASS** (`0` errors)
- `pnpm --filter @final-third/public-gateway typecheck`: **PASS** (`0` errors)
- `pnpm --filter @final-third/ops-gateway typecheck`: **PASS** (`0` errors)

---

## 2. Local D1 Migrations & `sqlite_master` Smoke Verification

Applied `services/dua-service/migrations/0001_init.sql` locally to all 3 regional D1 shards under `.wrangler/state`:

```pwsh
pnpm exec wrangler d1 migrations apply SHARD_EMEA --local --persist-to=../../.wrangler/state
pnpm exec wrangler d1 migrations apply SHARD_APAC --local --persist-to=../../.wrangler/state
pnpm exec wrangler d1 migrations apply SHARD_AMERICAS --local --persist-to=../../.wrangler/state
```

- `SHARD_EMEA` (`c2abbdfa-4fd5-44db-85d6-8b577f2dad6f`): `7 commands executed successfully`, `0001_init.sql ✅`
- `SHARD_APAC` (`d6aa008b-ba36-4635-8f3b-49a902d759d1`): `7 commands executed successfully`, `0001_init.sql ✅`
- `SHARD_AMERICAS` (`d153ce0f-3477-4083-9c8b-2b45c3ea0886`): `7 commands executed successfully`, `0001_init.sql ✅`

`sqlite_master` inspection on `SHARD_EMEA` confirmed all expected tables and indexes:

```json
[
  { "name": "idx_duas_active_feed", "type": "index" },
  { "name": "idx_duas_audit_event", "type": "index" },
  { "name": "idx_duas_receipt", "type": "index" },
  { "name": "ameen_receipts", "type": "table" },
  { "name": "dua_flags", "type": "table" },
  { "name": "duas", "type": "table" }
]
```

---

## 3. Staging Deploy Orchestration Dry-Run (`deploy-env.mjs`)

```pwsh
$env:CLOUDFLARE_ACCOUNT_ID = "5732073e8e2929e69b8ee7b47b5734fb"
node ./scripts/deploy-env.mjs --env staging --dry-run
```

```text
[deploy-env] [dry-run] Environment: staging
[deploy-env] [dry-run] Account ID: 5732073e8e2929e69b8ee7b47b5734fb
[deploy-env] [dry-run] Step 2 (D1 emea): ft-dua-emea-staging -> APPLY
[deploy-env] [dry-run] Step 2 (D1 apac): ft-dua-apac-staging -> APPLY
[deploy-env] [dry-run] Step 2 (D1 americas): ft-dua-americas-staging -> APPLY
[deploy-env] [dry-run] Step 3 (Service dua-service): DEPLOY
[deploy-env] [dry-run] Step 4 (Gateway public-gateway / final-third-public-gw-staging): DEPLOY
[deploy-env] [dry-run] Step 4 (Gateway ops-gateway / final-third-ops-gw-staging): DEPLOY
```

---

## 4. Automated Vitest Suites & Workspace Gates

| Suite | Test File(s) | Result | Key Invariants Verified |
|---|---|---|---|
| `@final-third/dua-service` (`receipt-crypto`) | `tests/receipt-crypto.test.ts` | **4 / 4 passed** | 256-bit `crypto.getRandomValues` receipt token entropy, `sha256Hex`, constant-time `timingSafeEqualHex` (equal/mismatch/malformed/non-hex rejection) |
| `@final-third/dua-service` (`purity-and-http`) | `tests/purity-and-http.test.ts` | **3 / 3 passed** | Fail-closed `default { fetch }` returning `503 UPSTREAM_UNAVAILABLE`, `DuaService` `WorkerEntrypoint` RPC delegation with injected clock, zero `Date.now`/`new Date`/`Math.random` in pure modules |
| `@final-third/dua-service` (`routing-feed-ameen`) | `tests/dua-service-routing-feed-ameen.test.ts` | **5 / 5 passed** | Single-shard routing + shard/ID mismatch `SHARD_ROUTING_ERROR`, `safeParse` validation & compact cursor (`<= 128` chars) `VALIDATION_ERROR`, empty `excludeIds: []`, 48h expiry exclusion, atomic `recordAmeen` idempotency + 12-city JSON1 cap + `NULL` coord omission |
| `@final-third/dua-service` (`receipts-moderation`) | `tests/dua-service-receipts-moderation.test.ts` | **4 / 4 passed** | Multi-shard & single-shard `getMyDuasByReceiptHashes` status mapping (`approved`/`flagged_review`/`removed`/`expired`), `deleteByReceiptHash` timing-safe check & immediate scrubbing (`deleted_by_sender` / `[deleted]`), `flagDua` auto-hold at 3, `resolveModerationItem` direct `id` + `audit_event_id` fallback |
| `@final-third/dua-service` (`adversarial`) | `tests/dua-service-adversarial.test.ts` | **4 / 4 passed** | Canonical UTC ISO normalization (`Z` vs `.001Z`), concurrent Ameen race & fresh duplicate `ameenCount`, 80-char `duaId` pagination cursor length (`<= 128` chars), edge-case moderation/receipt isolation |

- **E2 Total (`services/dua-service`):** `5` test files, **`20 passed (20)`**
- **Workspace Totals (`pnpm test`):** `24` test files, **`245 passed (245)`**
- **Full Gate (`pnpm check:wiki-links && pnpm check:all && pnpm build`):** **PASS**
