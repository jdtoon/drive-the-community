# ADR-001: Cloudflare Platform, Account Pinning & Service Rationale

- **Status:** Accepted (Empirical Preflight Verified in `C1` on 2026-12-07)
- **Date:** 2026-12-07

## Decision
Host 100% of application workloads, static assets, databases, object cache, real-time sockets, edge AI inference, and moderator authentication on **Cloudflare**, pinned exclusively to **`Drivethecommunity@junaidd.com's Account` (`5732073e8e2929e69b8ee7b47b5734fb`)**. Staging and production environments remain strictly isolated.

## Why Each Cloudflare Product Is Needed
1. **Workers Static Assets:** Hosts `apps/public-pwa` and `apps/ops-pwa` as two completely separate origins with independent manifests, service-worker scopes, and cache policies.
2. **Workers + Service-Binding RPC (`WorkerEntrypoint`):** Enforces capability isolation so internal services (`dua-service`, `guardian-service`, `night-hub-service`, `content-service`) have no public routes and accept only typed RPC calls.
3. **D1 (Horizontal Shards + Directory/Audit):** Serverless SQLite per region (`emea`, `apac`, `americas`) plus `directory-audit-db`, staying well below per-DB ceilings (500 MB Free / 10 GB Paid) with D1 Time Travel recovery.
4. **SQLite Durable Objects (`new_sqlite_classes`):** Three regional `NightBandHub` instances using WebSocket Hibernation to fan out live anonymous city beacons and great-circle Dua/Ameen arc events without a global bottleneck.
5. **Workers AI:** Fast server-side Adab & safety classification inside `guardian-service` with zero third-party AI vendor keys or egress latency.
6. **R2:** Caches normalized Quran Foundation passages and LaunchGood campaign snapshots so upstream hiccups never affect users or judges.
7. **Cloudflare Access:** Zero-trust authentication gate in front of `apps/ops-pwa` and `services/ops-gateway`, with server-side JWT `aud`/`iss` verification.
8. **Workers Logs & Traces:** `observability.enabled = true` and `observability.traces.enabled = true` on every Worker, with scrubbed structured JSON logs.

## Account Caution
`wrangler whoami` shows two similarly named accounts (`Drive The Community` = `dfd8...` vs `Drivethecommunity@junaidd.com's Account` = `5732073e8e2929e69b8ee7b47b5734fb`). Every Wrangler config, deploy script, and CI workflow MUST pin `5732073e8e2929e69b8ee7b47b5734fb`.

---

## Empirical Preflight Findings (`C1` — 2026-12-07)

All read-only and non-destructive preflight checks were executed strictly against account `5732073e8e2929e69b8ee7b47b5734fb` (`CLOUDFLARE_ACCOUNT_ID=5732073e8e2929e69b8ee7b47b5734fb`, Wrangler `4.114.0`, and `cloudflare_cloudflare` MCP). Zero operations touched `dfd8...`.

### 1. Account Pinning, Subdomain & Zones
- **Account:** `id: "5732073e8e2929e69b8ee7b47b5734fb"`, `type: "standard"`, `created_on: "2026-12-06T19:59:56.258795Z"`.
- **Workers Subdomain:** `drivethecommunity` (`*.drivethecommunity.workers.dev` verified `200 OK`; `0` deployed Worker scripts currently).
- **Custom Zones:** `GET /zones?account.id=5732073e8e2929e69b8ee7b47b5734fb` returned `200 OK` with `[]` (`0` custom zones). Staging and production deploy to `*.drivethecommunity.workers.dev` unless a custom domain/zone is added later.

### 2. Billing Tier & Entitlement Signals
- **Workers Account Settings:** `GET /accounts/5732073e8e2929e69b8ee7b47b5734fb/workers/account-settings` returned `200 OK` with `default_usage_model: "standard"` and `green_compute: false`.
- **Paid-Tier Signal:** Executing paid-gated Workers AI model `@cf/zai-org/glm-5.3` (`require_workers_paid: "true"`) succeeded `200 OK` (`3.25` neurons), and paid-adjacent endpoints (`r2`, `queues`, `hyperdrive`, `images`) all returned `200 OK`.
- **Subscription Scope Caveat:** `GET /accounts/5732073e8e2929e69b8ee7b47b5734fb/subscriptions` returned `HTTP 403` (`code: 10000`) because the active session/OAuth token lacks the `billing:read` scope. Exact plan invoice status should be confirmed directly in the Cloudflare Dashboard before scaling production quotas.

### 3. D1, R2 & Durable Objects SQLite Readiness
- **D1 (`200 OK`):** `wrangler d1 list` and `GET /d1/database` succeeded with `0` databases; Wrangler OAuth token holds `d1:write`. Ready for `C2` shard provisioning (`emea`, `apac`, `americas`, `directory-audit-db`).
- **R2 (`200 OK`):** `wrangler r2 bucket list` and `GET /r2/buckets` succeeded with `buckets: []`. R2 is **already activated** on the account (no manual R2 activation toggle blocks `C2`).
- **Durable Objects SQLite (`200 OK`):** `GET /workers/durable_objects/namespaces` succeeded with `0` namespaces. Paired with `default_usage_model: "standard"`, Wrangler `4.114.0`, and `compatibility_date: "2026-12-07"`, `new_sqlite_classes` and the WebSocket Hibernation API (`NightBandHub` in `E3`) are ready.

### 4. Workers AI Inference & Model Benchmark
Catalog search (`GET /ai/models/search`) returned `344` models. Empirical single-prompt checks against benign prayer text established the Layer 2 model strategy for `guardian-service` (`M2`):

| Model | Framing & Options | Latency | Neurons | Observed Behavior |
|---|---|---:|---:|---|
| `@cf/meta/llama-3.1-8b-instruct-fast` | Unframed raw dua prompt (no `response_format`) | `907 ms` | `1.26` | **Important finding:** Model refused raw religious text (*"I can't fulfill requests to worship..."*) when prompted conversationally without classifier framing. |
| `@cf/meta/llama-3.1-8b-instruct-fast` | Classifier system prompt (`<submission>` delimiters) + `response_format: { type: "json_object" }`, `temperature: 0` | **`250 ms`** | `0.89` | Returned clean schema JSON: `{"decision":"approved","reason_code":"prayer_request"}`. |
| `@cf/meta/llama-guard-3-8b` | Standard safety guard prompt | `610 ms` | `9.34` | Returned `\n\nsafe`. |
| `@cf/ibm-granite/granite-4.0-h-micro` | Classifier prompt + `response_format: { type: "json_object" }` | `1770 ms` | `0.27` | Returned clean JSON: `{"decision":"approved","reason_code":"appropriate_prayer_content"}`. |

- **Selected Primary Model (`M2`):** `@cf/meta/llama-3.1-8b-instruct-fast` (served as `@cf/meta/llama-3.1-8b-fast-v2`) with mandatory content-safety classifier system framing (`<submission>` delimiters), `response_format: { type: "json_object" }`, `temperature: 0`, and strict JSON parsing that fails safe to `flagged_review` (optionally cross-checked by `@cf/meta/llama-guard-3-8b`).

### 5. Cloudflare Access (Zero Trust) Readiness & `C3`/`M3` Workaround
- **Observed Status:** `GET /access/apps`, `/access/organizations`, and `/access/seats` all returned `HTTP 403` (`code: 9999`, `access.api.error.not_enabled`: *"Access is not enabled. Visit the Access dashboard at `https://dash.cloudflare.com/` and click the 'Enable Access' button."*).
- **Required Manual Prerequisite (Before `M3` Live Deployment):** An account owner must open Cloudflare Zero Trust in the dashboard for `5732073e8e2929e69b8ee7b47b5734fb` and click **`Enable Access`** (the Zero Trust Free plan supports up to 50 users).
- **Concrete `C3` / `M3` Workaround:** Neither `C3` (infrastructure & gateway scaffolding) nor `M3` local/CI verification is blocked. `services/ops-gateway` must implement full server-side Access JWT validation (`aud`, `iss`, and JWKS signature verification) with `Cache-Control: no-store`, and verify rejection/acceptance locally and in CI using signed test keypairs and test JWT fixtures until Zero Trust is toggled on for live staging deployment.

### 6. GitHub Actions CI (`F3`) Secret & API Token Scope Requirements
- **Current Repo Secrets (`jdtoon/drive-the-community`):** `0` configured secrets (`CLOUDFLARE_API_TOKEN` is missing; `.github/workflows/deploy-staging.yml` safely skips live deployment until added).
- **Required Token Scoping:** Create a dedicated Cloudflare API Token scoped **strictly** to account `5732073e8e2929e69b8ee7b47b5734fb` (never `dfd8...`) and store it as repository secret `CLOUDFLARE_API_TOKEN` in `F3`:
  - **Account Permissions (Core Deploy & Provisioning):** `Workers Scripts:Edit`, `D1:Edit`, `R2:Edit`, `Workers AI:Read` (or `Edit`), `Account Settings:Read`
  - **Account Zero Trust Permissions (Once Access is enabled for `M3`):** `Access: Organizations, Identity Providers, and Groups:Read`, `Access: Apps and Policies:Edit`
  - **Optional (Billing Verification):** `Billing:Read` (only if automated plan checks are added later; not required for deploys).

Full redacted CLI/MCP verification outputs are archived in [docs/evidence/C1/proof.md](../../docs/evidence/C1/proof.md).
