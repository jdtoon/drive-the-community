# Verification Proof — `C3` (Issue #12)

- **Issue:** [#12](https://github.com/jdtoon/drive-the-community/issues/12) — `[C3] Build @final-third/rpc-types, @final-third/errors, services/public-gateway & services/ops-gateway`
- **Account Pinning:** Cloudflare Account `5732073e8e2929e69b8ee7b47b5734fb` (`compatibility_date: "2026-12-07"`, `observability.enabled: true`, `observability.logs.enabled: true`, `observability.traces.enabled: true`)
- **Packages & Services:** `@final-third/errors@0.1.0`, `@final-third/rpc-types@0.1.0`, `@final-third/public-gateway@0.1.0`, `@final-third/ops-gateway@0.1.0`, `scripts/dev-local.mjs`
- **Branch:** `feat/c3-rpc-gateways`
- **Date Verified:** 2026-12-08
- **Tooling:** `wrangler 4.114.0` (`workerd 1.20260722.1`), `hono 5.0.0`, `@hono/zod-validator 0.9.1`, `zod 4.6.7`, `jose 6.3.0`, `Vitest v3.1.4`, `TypeScript 5.8.3`, `Biome 2.4.15`

> **Redaction Note:** All secrets, JWT assertions, private receipt tokens, email addresses, and client IP addresses are redacted. Local verification used synthetic test keys and non-routable local endpoints (`127.0.0.1:8787`, `127.0.0.1:8788`).

---

## 1. `wrangler types` & TypeScript Verification

Both edge gateways validate cleanly against `wrangler.jsonc` (local dev, `env.staging`, `env.production`) and regenerate `worker-configuration.d.ts` before `tsc --noEmit`:

```pwsh
pnpm --filter @final-third/public-gateway run types
pnpm --filter @final-third/ops-gateway run types
```

```text
$ wrangler types
 ⛅️ wrangler 4.114.0
───────────────────────────────────────────────
Generating project types...
interface __BaseEnv_Env {
  RL_PUBLIC_WRITE: RateLimit;
  RL_PUBLIC_READ: RateLimit;
  ENVIRONMENT: "staging" | "production" | "local";
  SERVICE_NAME: "public-gateway";
  ALLOWED_ORIGINS: ...;
  RATE_LIMIT_SALT: ...;
  DUA_SERVICE: Service;
  GUARDIAN_SERVICE: Service;
  NIGHT_HUB_SERVICE: Service;
  CONTENT_SERVICE: Service;
}
✨ Types written to worker-configuration.d.ts

$ wrangler types
 ⛅️ wrangler 4.114.0
───────────────────────────────────────────────
Generating project types...
interface __BaseEnv_Env {
  RL_OPS: RateLimit;
  ENVIRONMENT: "staging" | "production" | "local";
  SERVICE_NAME: "ops-gateway";
  ALLOWED_ORIGINS: ...;
  RATE_LIMIT_SALT: ...;
  ACCESS_ISSUER: "https://drivethecommunity.cloudflareaccess.com";
  ACCESS_AUD: "";
  ACCESS_JWKS_URL: "";
  DUA_SERVICE: Service;
  GUARDIAN_SERVICE: Service;
}
✨ Types written to worker-configuration.d.ts
```

- `pnpm --filter @final-third/public-gateway typecheck`: **PASS** (`0` errors)
- `pnpm --filter @final-third/ops-gateway typecheck`: **PASS** (`0` errors)

---

## 2. Live Local Gateway Stack (`scripts/dev-local.mjs`)

Started `node scripts/dev-local.mjs`, which boots `services/public-gateway` on `http://127.0.0.1:8787` and `services/ops-gateway` on `http://127.0.0.1:8788` sharing `--persist-to .wrangler/state` (passing `--compatibility-date 2026-07-29` locally for `wrangler@4.114.0`'s bundled `workerd@1.20260722.1`, while preserving `compatibility_date: "2026-12-07"` in both `wrangler.jsonc` files for remote Cloudflare Workers).

### Captured HTTP Responses

1. **`GET http://127.0.0.1:8787/health` (`200 OK`)**
   ```json
   {
     "status": "ok",
     "service": "public-gateway",
     "version": "0.1.0",
     "env": "local"
   }
   ```

2. **`GET http://127.0.0.1:8788/health` (`200 OK`)**
   - Headers:
     - `cache-control: no-store, no-cache, must-revalidate, private`
     - `pragma: no-cache`
     - `x-content-type-options: nosniff`
   - Body:
     ```json
     {
       "status": "ok",
       "service": "ops-gateway",
       "version": "0.1.0",
       "env": "local"
     }
     ```

3. **`GET http://127.0.0.1:8788/ops/api/queue` (Unauthenticated — Fail-Closed `401`)**
   - Headers:
     - `cache-control: no-store, no-cache, must-revalidate, private`
     - `pragma: no-cache`
     - `x-content-type-options: nosniff`
   - Body:
     ```json
     {
       "error": "Cloudflare Access audience is not configured.",
       "code": "UNAUTHORIZED",
       "requestId": "f87ca2b8-4e40-467a-bd4e-17608283c9de"
     }
     ```

- Clean termination confirmed (`Get-Process -Name workerd` returned `0` lingering processes).

---

## 3. Automated Vitest Suites & Workspace Gates

| Package / Service | Test File(s) | Result | Key Invariants Verified |
|---|---|---|---|
| `@final-third/errors` | `tests/app-error.test.ts` (11), `tests/prototype-pollution.regression.test.ts` (2) | **13 / 13 passed** | RPC error wire encoding (`[ft-app-error]`), `tryParseAppError`, `toErrorResponse` redaction, prototype-pollution resistance, `fromShardRoutingError`, `assertNever` |
| `@final-third/rpc-types` | `tests/rpc-contracts.test.ts` | **9 / 9 passed** | Zod v4 validation for submissions, `SubmitDuaResponse` union, moderation decisions, `DuaId` shard prefix enforcement |
| `@final-third/public-gateway` | `tests/public-gateway-middleware.test.ts` (6), `tests/public-gateway-routes.test.ts` (6) | **12 / 12 passed** | Fail-closed CORS, salted SHA-256 IP rate limiting, all 4 `POST /api/duas` outcomes (`201`/`202`/`422`/`200`) + SHA-256 receipt hashing, `/api/watch`, `/api/duas/:id/{ameen,flag,DELETE}`, `/api/my-duas/lookup`, `/api/qiyam/content`, `/api/globe/{snapshot,ws}`, scrubbed logging, `503 UPSTREAM_UNAVAILABLE` |
| `@final-third/ops-gateway` | `tests/ops-gateway.test.ts` | **5 / 5 passed** | Fail-closed Access JWT (`aud`, `iss`, expired, invalid signature, empty `ACCESS_AUD`), `Cache-Control: no-store` on all responses (`OPTIONS`, `401`, `403`, `/health`, `/ops/api/*`), CORS, queue/audit/controls RPC routes & `503` fallback |

- **C3 Total:** `6` test files, **`39 passed (39)`**
- **Workspace Totals (`pnpm test`):** `14` test files, **`200 passed (200)`**
- **Static & Build Gates (`pnpm check:all && pnpm build`):**
  - `pnpm check:version-drift`: **PASS** (`v0.1.0`)
  - `pnpm check:wiki-links`: **PASS** (`22` markdown files verified)
  - `pnpm check:bloat`: **PASS** (`83` source files `<= 600` lines)
  - `pnpm lint` (`biome check .`): **PASS** (`130` files)
  - `pnpm typecheck`: **PASS**
  - `pnpm build`: **PASS**
