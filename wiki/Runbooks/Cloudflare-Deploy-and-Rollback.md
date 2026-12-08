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
5. **Static Assets PWAs:** Builds and deploys `apps/public-pwa` and `apps/ops-pwa` (`--env <env>`) if present.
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

## 6. D1 Time Travel Recovery (Rehearsed in `C5`)

```bash
# Inspect recovery bookmark before any destructive operation
CLOUDFLARE_ACCOUNT_ID=5732073e8e2929e69b8ee7b47b5734fb \
  pnpm exec wrangler d1 time-travel info ft-dua-emea-staging

# Restore to a verified timestamp or bookmark (staging drill first!)
CLOUDFLARE_ACCOUNT_ID=5732073e8e2929e69b8ee7b47b5734fb \
  pnpm exec wrangler d1 time-travel restore ft-dua-emea-staging --timestamp="<ISO-8601>"
```

Always validate row counts and audit sequence continuity before reopening writes. See [docs/evidence/F3/proof.md](../../docs/evidence/F3/proof.md) for CI/CD and environment audit evidence.
