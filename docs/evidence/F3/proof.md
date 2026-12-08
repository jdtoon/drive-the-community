# Verification Proof — `F3` (Issue #3)

- **Issue:** [#3](https://github.com/jdtoon/drive-the-community/issues/3) — `[F3] Wire GitHub Actions CI, automated staging deploy, pinned-SHA production promotion & deploy orchestrator`
- **Cloudflare Account:** `5732073e8e2929e69b8ee7b47b5734fb` (strictly pinned; zero operations touched any other account)
- **Branch:** `feat/f3-ci-deploy-orchestrator`
- **Date Verified:** 2026-12-08

> **Redaction Note:** All API tokens, secrets, and personal identifiers are redacted.

---

## 1. GitHub Environments, Secrets & `main` Branch Protection Audit

| Check | Endpoint / Command | Result |
|---|---|---|
| Staging environment | `gh api repos/jdtoon/drive-the-community/environments` | Present (`id: 29850003059`, `name: "staging"`) |
| Production environment | `PUT /repos/jdtoon/drive-the-community/environments/production` | Created & verified (`200 OK`, `id: 29957301870`, `name: "production"`) |
| Repository secret | `gh secret list --repo jdtoon/drive-the-community` | `CLOUDFLARE_API_TOKEN` present (`2026-12-08T05:00:23Z`) |
| `main` branch protection | `PUT /repos/jdtoon/drive-the-community/branches/main/protection` | `200 OK` — requires `Gates, Lint, Typecheck, Test & Build` (`app_id: 15368`, `strict: true`), `allow_force_pushes: false`, `allow_deletions: false` |

---

## 2. Deploy & Rollback Orchestrator Verification

### Account Guardrail Rejection (`CLOUDFLARE_ACCOUNT_ID` absent or mismatched)
```text
[deploy-env] ERROR: CLOUDFLARE_ACCOUNT_ID is required and must equal 5732073e8e2929e69b8ee7b47b5734fb. Refusing to proceed. (exit 1)
[deploy-env] ERROR: CLOUDFLARE_ACCOUNT_ID mismatch: got "dfd80000000000000000000000000000", expected pinned account "5732073e8e2929e69b8ee7b47b5734fb". (exit 1)
[rollback-env] ERROR: CLOUDFLARE_ACCOUNT_ID mismatch: got "dfd80000000000000000000000000000", expected pinned account "5732073e8e2929e69b8ee7b47b5734fb". (exit 1)
```

### Dry-Run Output (`node ./scripts/deploy-env.mjs --env staging --dry-run`)
```text
[deploy-env] [dry-run] Environment: staging
[deploy-env] [dry-run] Account ID: 5732073e8e2929e69b8ee7b47b5734fb
[deploy-env] [dry-run] Step 1 (Placeholders): check final-third-dua-staging, final-third-guardian-staging, final-third-night-hub-staging, final-third-content-staging via Cloudflare API; deploy workers_dev=false stubs only if missing
[deploy-env] [dry-run] Step 2 (D1 directoryAudit): ft-directory-audit-staging -> SKIP (config/migrations absent)
[deploy-env] [dry-run] Step 2 (D1 emea): ft-dua-emea-staging -> SKIP (config/migrations absent)
[deploy-env] [dry-run] Step 2 (D1 apac): ft-dua-apac-staging -> SKIP (config/migrations absent)
[deploy-env] [dry-run] Step 2 (D1 americas): ft-dua-americas-staging -> SKIP (config/migrations absent)
[deploy-env] [dry-run] Step 3 (Service dua-service): SKIP (wrangler.jsonc absent)
[deploy-env] [dry-run] Step 3 (Service guardian-service): SKIP (wrangler.jsonc absent)
[deploy-env] [dry-run] Step 3 (Service night-hub-service): SKIP (wrangler.jsonc absent)
[deploy-env] [dry-run] Step 3 (Service content-service): SKIP (wrangler.jsonc absent)
[deploy-env] [dry-run] Step 4 (Gateway public-gateway / final-third-public-gw-staging): DEPLOY
[deploy-env] [dry-run] Step 4 (Gateway ops-gateway / final-third-ops-gw-staging): DEPLOY
[deploy-env] [dry-run] Step 5 (PWA public-pwa / final-third-public-pwa-staging): SKIP (wrangler.jsonc absent)
[deploy-env] [dry-run] Step 5 (PWA ops-pwa / final-third-ops-pwa-staging): SKIP (wrangler.jsonc absent)
[deploy-env] [dry-run] Step 6 (Health): verify https://final-third-public-gw-staging.drivethecommunity.workers.dev/health, https://final-third-ops-gw-staging.drivethecommunity.workers.dev/health, and 401+no-store on https://final-third-ops-gw-staging.drivethecommunity.workers.dev/ops/api/queue
```

### Rollback Dry-Run Output (`node ./scripts/rollback-env.mjs --env staging --all --dry-run`)
```text
[rollback-env] Target environment="staging", account="5732073e8e2929e69b8ee7b47b5734fb" [dry-run]
[rollback-env] Note: D1 migrations are additive and backward-compatible; D1 schemas are never auto-reverted during Worker rollback.
[rollback-env] [dry-run] Would execute: wrangler rollback --name final-third-public-pwa-staging --yes ...
... (8 targets total; completed cleanly)
```

---

## 3. Local Verification Gates

- `pnpm check:all && pnpm build` (includes `scripts/tests/deploy-env.test.ts` via `vitest run --config ./scripts/vitest.config.ts`) — verified green before PR merge.
- Live `Deploy Staging` workflow run URL & live staging `/health` (`200`) + `/ops/api/queue` (`401` + `Cache-Control: no-store`) proof will be appended immediately after squash-merging PR to `main`.
