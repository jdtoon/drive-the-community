# Runbook: Cloudflare Deploy, Promotion, Rollback & Recovery

> **Pinned Account:** `Drivethecommunity@junaidd.com's Account` (`5732073e8e2929e69b8ee7b47b5734fb`)

## 1. Staging Deploy (Automatic on `main`)
- Triggered by `.github/workflows/deploy-staging.yml`.
- Always deploys internal RPC services (`dua`, `guardian`, `night-hub`, `content`) before gateways (`public-gateway`, `ops-gateway`) and Static Assets PWAs (`public-pwa`, `ops-pwa`).
- Record deployed SHA and verify `/health` + staging URLs.

## 2. Production Promotion (Manual Pinned SHA Only)
1. Confirm the target `commit_sha` passed `CI Verify` and was verified in Staging (proof issue linked).
2. Run GitHub Action **Promote Production** (`.github/workflows/promote-production.yml`) supplying:
   - `commit_sha`: full 40-char SHA from `main`
   - `release_version`: e.g. `v1.0.0-rc.1` or `v1.0.0`
   - `staging_proof_issue`: e.g. `#30`
3. Verify production `/health`, Public PWA load, and Ops PWA Cloudflare Access block (`401/302` without Access session).
4. Record the deployed release tag and SHA in [CHANGELOG.md](../../CHANGELOG.md) and the release issue.

## 3. Rollback Procedure
- **Fast Worker rollback:** Re-run **Promote Production** with the previous known-good `commit_sha`, OR use `wrangler rollback` per affected Worker with `CLOUDFLARE_ACCOUNT_ID=5732073e8e2929e69b8ee7b47b5734fb`.
- **D1 Schema Safety Rule:** All migrations during build week are **additive and backward-compatible** so rolling back a Worker SHA never breaks the existing schema.

## 4. D1 Time Travel Recovery (Rehearsed in `C5`)
```bash
# Inspect recovery bookmark before any destructive operation
wrangler d1 time-travel info ft-dua-emea-staging
# Restore to a verified timestamp or bookmark (staging drill first!)
wrangler d1 time-travel restore ft-dua-emea-staging --timestamp="<ISO-8601>"
```
Always validate row counts and audit sequence continuity before reopening writes.
