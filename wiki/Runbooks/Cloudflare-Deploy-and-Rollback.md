# Runbook: Cloudflare Deploy, Promotion, Rollback & Recovery

> **Pinned Account:** `Drivethecommunity@junaidd.com's Account` (`5732073e8e2929e69b8ee7b47b5734fb`) — `scripts/deploy-env.mjs` and `scripts/rollback-env.mjs` abort immediately if `CLOUDFLARE_ACCOUNT_ID` or `environments.json` differs.

---

## 1. GitHub Environments, Secrets & Branch Protection

- **Environments (`jdtoon/drive-the-community`):** `staging` and `production` both exist on GitHub.
- **Repository Secret:** `CLOUDFLARE_API_TOKEN` is configured (scoped strictly to account `5732073e8e2929e69b8ee7b47b5734fb`) and accessible to both `staging` and `production` workflows.
- **Branch Protection (`main`):** Enabled via `PUT /repos/jdtoon/drive-the-community/branches/main/protection` requiring `CI Verify` (`Gates, Lint, Typecheck, Test & Build`, strict up-to-date branch check) with `allow_force_pushes: false` and `allow_deletions: false`.

---

## 2. Deployment URLs (`*.drivethecommunity.workers.dev`)

| Surface | Staging (`--env staging`) | Production (`--env production`) |
|---|---|---|
| Public Gateway | `https://final-third-public-gw-staging.drivethecommunity.workers.dev` | `https://final-third-public-gw.drivethecommunity.workers.dev` |
| Ops Gateway | `https://final-third-ops-gw-staging.drivethecommunity.workers.dev` | `https://final-third-ops-gw.drivethecommunity.workers.dev` |
| Public PWA | `https://final-third-public-pwa-staging.drivethecommunity.workers.dev` | `https://final-third-public-pwa.drivethecommunity.workers.dev` |
| Ops PWA | `https://final-third-ops-pwa-staging.drivethecommunity.workers.dev` | `https://final-third-ops-pwa.drivethecommunity.workers.dev` |
| Launch Site | `https://final-third-launch-staging.drivethecommunity.workers.dev` | `https://final-third-launch.drivethecommunity.workers.dev` |

---

## 3. Ordered Deploy Orchestrator (`scripts/deploy-env.mjs`)

All staging and production deployments run through `scripts/deploy-env.mjs`, reading [environments.json](../../environments.json) as single source of truth:

```bash
# Dry-run plan check (no Cloudflare API token required; account ID still enforced)
CLOUDFLARE_ACCOUNT_ID=5732073e8e2929e69b8ee7b47b5734fb \
  node ./scripts/deploy-env.mjs --env staging --dry-run

# Live staging or production deploy
CLOUDFLARE_ACCOUNT_ID=5732073e8e2929e69b8ee7b47b5734fb \
CLOUDFLARE_API_TOKEN=<token> \
  node ./scripts/deploy-env.mjs --env staging --sha <40-char-sha>
```

Deterministic 6-step order:
1. **Internal Service Placeholders:** Paginates `GET /accounts/5732073e8e2929e69b8ee7b47b5734fb/workers/scripts` (`per_page=100`). For any script in `environments.<env>.services` missing on Cloudflare, deploys a `workers_dev: false` `503 UPSTREAM_UNAVAILABLE` stub (stripping `WRANGLER_OUTPUT_FILE_DIRECTORY` / `WRANGLER_OUTPUT_FILE_PATH` from the child process env). Never overwrites existing services.
2. **Additive D1 Migrations:** Applies pending SQL migrations in deterministic order `directoryAudit` (`services/guardian-service`) → `emea` → `apac` → `americas` (`services/dua-service`) using `wrangler d1 migrations apply <dbName> -c <config> --env <env> --remote` whenever the service config and non-empty `migrations/` directory exist.
3. **Internal RPC Services:** Deploys `dua-service`, `guardian-service`, `night-hub-service`, and `content-service` (`--env <env>`) if present.
4. **Edge Gateways:** Deploys `services/public-gateway` and `services/ops-gateway` (`--env <env>`).
5. **Static Assets PWAs & Launch Site:** Builds and deploys `apps/public-pwa`, `apps/ops-pwa`, and `apps/launch-site` (`--env <env>`) if present.
6. **Post-Deploy Verification:** Polls `/health` on both gateways (exponential backoff up to 60s, asserting `200 { "status": "ok" }`) and verifies `GET /ops/api/queue` on `ops-gateway` fails closed with `401` and `Cache-Control: no-store`.

---

## 4. Staging Deploy & Production Promotion Workflows

- **Staging (`.github/workflows/deploy-staging.yml`):** Automatically runs on every push to `main` (or manual `workflow_dispatch`), runs `pnpm check:all && pnpm build`, sets `WRANGLER_OUTPUT_FILE_DIRECTORY=${{ runner.temp }}`, executes `node ./scripts/deploy-env.mjs --env staging`, and runs `node ./scripts/rollback-env.mjs --env staging` on failure.
- **Production Promotion (`.github/workflows/promote-production.yml`):** Manual `workflow_dispatch` only. Validates `inputs.commit_sha` matches `^[0-9a-f]{40}$` and is an ancestor of `origin/main` (`git merge-base --is-ancestor`), runs `pnpm check:all && pnpm build`, deploys via `deploy-env.mjs --env production --sha ... --release ...`, rolls back via `rollback-env.mjs --env production` on failure, and records release details in `$GITHUB_STEP_SUMMARY` and [CHANGELOG.md](../../CHANGELOG.md).

---

## 5. Rollback Procedure (`scripts/rollback-env.mjs` & `wrangler rollback`)

**D1 Schema Safety Rule:** All D1 migrations during build week are **additive and backward-compatible**. `rollback-env.mjs` never auto-reverts D1 schemas so rolling back a Worker SHA never breaks live data.

```bash
# Dry-run rollback plan for all workers in staging
CLOUDFLARE_ACCOUNT_ID=5732073e8e2929e69b8ee7b47b5734fb \
  node ./scripts/rollback-env.mjs --env staging --all --dry-run

# Roll back workers recorded in WRANGLER_OUTPUT_FILE_DIRECTORY (used by CI on failure)
CLOUDFLARE_ACCOUNT_ID=5732073e8e2929e69b8ee7b47b5734fb \
CLOUDFLARE_API_TOKEN=<token> \
WRANGLER_OUTPUT_FILE_DIRECTORY=/tmp/wrangler-out \
  node ./scripts/rollback-env.mjs --env staging

# Roll back a single Worker (optionally to a specific version ID)
CLOUDFLARE_ACCOUNT_ID=5732073e8e2929e69b8ee7b47b5734fb \
CLOUDFLARE_API_TOKEN=<token> \
  node ./scripts/rollback-env.mjs --env production --worker final-third-public-gw [--version-id <id>]

# Equivalent direct Wrangler command
CLOUDFLARE_ACCOUNT_ID=5732073e8e2929e69b8ee7b47b5734fb \
  pnpm exec wrangler rollback --name final-third-public-gw --yes --message "manual rollback"
```

First-deploy resilience: if a newly created Worker has no prior version, `rollback-env.mjs` logs a clear warning and continues rolling back the remaining Workers.

---

## 6. D1 Time Travel Recovery (Verified in `C5`)

```bash
# 1. Inspect current recovery bookmark before any destructive operation
CLOUDFLARE_ACCOUNT_ID=5732073e8e2929e69b8ee7b47b5734fb \
  pnpm exec wrangler d1 time-travel info ft-dua-emea-staging --json

# 2. Restore to a verified bookmark (or --timestamp="<ISO-8601>")
CLOUDFLARE_ACCOUNT_ID=5732073e8e2929e69b8ee7b47b5734fb \
  pnpm exec wrangler d1 time-travel restore ft-dua-emea-staging --bookmark="<bookmark>" --json
```

Always validate row counts and `ft-directory-audit-*` sequence continuity before reopening writes.

### Empirical Staging Drill Timings (`C5`, 2026-12-10, Account `5732073e8e2929e69b8ee7b47b5734fb`)

| Operation | Target | Observed Duration | Result |
|---|---|---|---|
| Worker rollback to prior version (`5af91c3c-...`) | `final-third-public-gw-staging` | `6.50s` | `100%` traffic shifted; `/health` returned `200 {"status":"ok","service":"public-gateway","version":"0.1.0","env":"staging"}` |
| Worker restore to latest version (`8c4b938a-...`) | `final-third-public-gw-staging` | `6.50s` | `100%` traffic restored; `/health` returned `200 {"status":"ok",...}` |
| D1 Time Travel restore to pre-drill bookmark | `ft-dua-emea-staging` | `4.49s` | Synthetic row (`emea_c5drill20261210`) removed (`dua_count` `6 → 5`); `ft-directory-audit-staging` `audit_events` count (`14`) unchanged |

---

## 7. Adding a 4th Regional D1 Shard Without Data Migration (Verified in `C5`)

1. Provision the new D1 database (`ft-dua-mena-staging` / `ft-dua-mena-prod`) and record its UUID in `environments.json` and `services/dua-service/wrangler.jsonc`.
2. Apply `services/dua-service/migrations/` to the new shard via `scripts/deploy-env.mjs`.
3. Add the new shard & prefix (`mena` / `mena_`) to `@final-third/shard-router` (`REGION_SHARDS`, `prefixForShard`, `shardFromDuaId`, `resolveShardBinding`) and carve its longitude range (e.g. `[25, 60)` from `emea`) in `shardForLongitude`.
4. **Zero row migration:** Existing `emea_*` dua IDs remain permanently pinned to `ft-dua-emea-*` via their immutable ID prefix while all newly created duas in `[25, 60)` receive `mena_*` IDs and route to `ft-dua-mena-*`. Proven by `packages/shard-router/tests/fourth-shard-expansion.test.ts`.

See [docs/evidence/F3/proof.md](../../docs/evidence/F3/proof.md) for CI/CD setup and [docs/evidence/C5/proof.md](../../docs/evidence/C5/proof.md) for the full redacted recovery drill transcript.
