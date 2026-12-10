# C5 Verification Proof — Staging Rollback, D1 Time Travel Drill & 4th-Shard Expansion

- **Issue:** [#14](https://github.com/jdtoon/drive-the-community/issues/14) (`C5`)
- **Date:** 2026-12-10
- **Environment:** Cloudflare Staging on Account `5732073e8e2929e69b8ee7b47b5734fb` (`Drivethecommunity@junaidd.com's Account`) & Local Vitest
- **Release / Version:** `v0.1.0`
- **Production Impact:** None (all drills executed strictly in staging)

---

## 1. Staging Worker Rollback & Restore (`final-third-public-gw-staging`)

Target account verified via `CLOUDFLARE_ACCOUNT_ID=5732073e8e2929e69b8ee7b47b5734fb` + `pnpm exec wrangler whoami`.

- **Initial active version:** `8c4b938a-7f7b-4031-8389-ecd82c13bf58` (created `2026-12-09T19:57:43.843Z`)
- **Prior version:** `5af91c3c-7a3a-4792-8ebf-bd92da2e3ded` (created `2026-12-09T19:39:42.806Z`)

### 1a. Rollback to Prior Version (`6.50s`)
```text
$ CLOUDFLARE_ACCOUNT_ID=5732073e8e2929e69b8ee7b47b5734fb \
  pnpm exec wrangler rollback 5af91c3c-7a3a-4792-8ebf-bd92da2e3ded \
  --name final-third-public-gw-staging --yes \
  --message "C5 staging rollback drill to prior version"

SUCCESS Worker Version 5af91c3c-7a3a-4792-8ebf-bd92da2e3ded has been deployed to 100% of traffic.
Current Version ID: 5af91c3c-7a3a-4792-8ebf-bd92da2e3ded
Rollback elapsed: 6.50s
```

Post-rollback `/health` check (`GET https://final-third-public-gw-staging.drivethecommunity.workers.dev/health`):
```json
{"status":"ok","service":"public-gateway","version":"0.1.0","env":"staging"}
```

### 1b. Restore to Latest Version (`6.50s`)
```text
$ CLOUDFLARE_ACCOUNT_ID=5732073e8e2929e69b8ee7b47b5734fb \
  pnpm exec wrangler rollback 8c4b938a-7f7b-4031-8389-ecd82c13bf58 \
  --name final-third-public-gw-staging --yes \
  --message "C5 staging rollback drill restore to latest"

SUCCESS Worker Version 8c4b938a-7f7b-4031-8389-ecd82c13bf58 has been deployed to 100% of traffic.
Current Version ID: 8c4b938a-7f7b-4031-8389-ecd82c13bf58
Restore elapsed: 6.50s
```

Post-restore `/health` check (`GET https://final-third-public-gw-staging.drivethecommunity.workers.dev/health`):
```json
{"status":"ok","service":"public-gateway","version":"0.1.0","env":"staging"}
```

Redacted `wrangler deployments list --name final-third-public-gw-staging` confirmed both transitions recorded with author `[REDACTED]` and latest active version restored to `8c4b938a-7f7b-4031-8389-ecd82c13bf58` (`100%`).

---

## 2. Staging D1 Time Travel Recovery Drill (`ft-dua-emea-staging`)

### 2a. Pre-Drill Baseline
- `wrangler d1 time-travel info ft-dua-emea-staging --json`:
  - `bookmark`: `00000018-00000000-0000513d-68d6d63d5c211710c79f468c11d4dcde`
- `ft-dua-emea-staging`: `dua_count = 5`
- `ft-directory-audit-staging`: `audit_count = 14`, `max_audit_id = f18aff43-109d-4247-a3f7-318cbe599aa6`

### 2b. Synthetic Write & Bookmark Advance
Inserted synthetic row `emea_c5drill20261210` into `ft-dua-emea-staging`:
- `ft-dua-emea-staging`: `dua_count = 6`
- New bookmark: `00000018-00000002-0000513d-ffe1cb2f9a8874996f25146a480c6d1c`

### 2c. Time Travel Restore (`4.49s`) & Continuity Verification
```text
$ CLOUDFLARE_ACCOUNT_ID=5732073e8e2929e69b8ee7b47b5734fb \
  pnpm exec wrangler d1 time-travel restore ft-dua-emea-staging \
  --bookmark="00000018-00000000-0000513d-68d6d63d5c211710c79f468c11d4dcde" --json

{
  "bookmark": "00000018-00000000-0000513d-68d6d63d5c211710c79f468c11d4dcde",
  "previous_bookmark": "00000018-ffffffff-0000513d-85adc0fa4ab211f5f0a983bced5c5dd2",
  "message": "Resetting Durable Object to restore database to bookmark: 00000018-00000000-0000513d-68d6d63d5c211710c79f468c11d4dcde"
}
D1 Time Travel restore elapsed: 4.49s
```

Post-restore queries:
- `ft-dua-emea-staging`: `dua_count = 5`, `drill_row_count = 0` (synthetic row cleanly rolled back)
- `ft-directory-audit-staging`: `audit_count = 14`, `max_audit_id = f18aff43-109d-4247-a3f7-318cbe599aa6` (audit sequence continuity 100% intact)

---

## 3. 4th-Shard Horizontal Expansion Invariant (`@final-third/shard-router`)

- Added unit test suite [`packages/shard-router/tests/fourth-shard-expansion.test.ts`](../../../packages/shard-router/tests/fourth-shard-expansion.test.ts) proving that adding a hypothetical 4th shard (`mena`, longitude `[25, 60)`) routes new writes to `mena_*` while pre-existing `emea_*` dua IDs remain permanently pinned to `ft-dua-emea-*` with **zero row migration**.
- Updated [`wiki/Runbooks/Cloudflare-Deploy-and-Rollback.md`](../../../wiki/Runbooks/Cloudflare-Deploy-and-Rollback.md) and [`wiki/ADRs/002-horizontal-d1-sharding.md`](../../../wiki/ADRs/002-horizontal-d1-sharding.md) with observed timings and expansion steps.

---

## 4. Automated Workspace Verification

- `pnpm check:all && pnpm build`: **PASS** (all static gates, Biome lint/format, TypeScript typecheck, Vitest suites including `fourth-shard-expansion.test.ts`, and workspace builds green).
