# Verification Proof — `C2` (Issue #11)

- **Issue:** [#11](https://github.com/jdtoon/drive-the-community/issues/11) — `[C2] Provision isolated staging & production D1 shards + R2 buckets + @final-third/shard-router`
- **Environment:** Cloudflare Account `5732073e8e2929e69b8ee7b47b5734fb` (strictly scoped via `CLOUDFLARE_ACCOUNT_ID=5732073e8e2929e69b8ee7b47b5734fb`; zero operations touched any other account)
- **Package:** `@final-third/shard-router@0.1.0` (`packages/shard-router/`)
- **Branch:** `feat/c2-d1-shards-router`
- **Date Verified:** 2026-12-08
- **Tooling:** `wrangler 4.114.0`, `Vitest v3.1.4`, `TypeScript 5.8.3`, `Biome 2.4.15`

> **Redaction Note:** All API tokens, OAuth/bearer headers, email addresses, and personal account-owner names are redacted. Only pinned account ID `5732073e8e2929e69b8ee7b47b5734fb`, resource names, and non-secret D1 UUIDs are recorded.

---

## 1. Provisioned Cloudflare D1 Databases (8) & R2 Buckets (2)

### Staging D1 Shards & Directory DB

| Logical Role | Database Name | Location Hint | D1 UUID |
|---|---|---|---|
| `directoryAudit` | `ft-directory-audit-staging` | `WEUR` | `f921eb33-90af-4b8c-8dfe-455964d6985f` |
| `shards.emea` | `ft-dua-emea-staging` | `WEUR` | `c2abbdfa-4fd5-44db-85d6-8b577f2dad6f` |
| `shards.apac` | `ft-dua-apac-staging` | `APAC` | `d6aa008b-ba36-4635-8f3b-49a902d759d1` |
| `shards.americas` | `ft-dua-americas-staging` | `ENAM` | `d153ce0f-3477-4083-9c8b-2b45c3ea0886` |

### Production D1 Shards & Directory DB

| Logical Role | Database Name | Location Hint | D1 UUID |
|---|---|---|---|
| `directoryAudit` | `ft-directory-audit-prod` | `WEUR` | `f64077c2-d64c-47ff-83a5-444e94c9ad52` |
| `shards.emea` | `ft-dua-emea-prod` | `WEUR` | `5d6d7e37-96ed-4cd1-afbe-c6bfdc8e3c1d` |
| `shards.apac` | `ft-dua-apac-prod` | `APAC` | `585b52ea-a8e2-4f19-9c44-7c9d516897c6` |
| `shards.americas` | `ft-dua-americas-prod` | `ENAM` | `70300344-e3f3-4830-9b40-bec9381b1799` |

### R2 Content-Cache Buckets

| Environment | Bucket Name | Location Hint | Storage Class |
|---|---|---|---|
| `staging` | `ft-content-cache-staging` | `weur` | `Standard` |
| `production` | `ft-content-cache-prod` | `weur` | `Standard` |

### Scoped Wrangler CLI Listing Output (`CLOUDFLARE_ACCOUNT_ID=5732073e8e2929e69b8ee7b47b5734fb`)

```pwsh
$env:CLOUDFLARE_ACCOUNT_ID="5732073e8e2929e69b8ee7b47b5734fb"
pnpm exec wrangler d1 list
pnpm exec wrangler r2 bucket list
```

```text
 ⛅️ wrangler 4.114.0 (update available 4.171.1)
───────────────────────────────────────────────
┌──────────────────────────────────────┬────────────────────────────┬──────────────────────────┬────────────┬──────────────┬────────────┬───────────┐
│ uuid                                 │ name                       │ created_at               │ version    │ jurisdiction │ num_tables │ file_size │
├──────────────────────────────────────┼────────────────────────────┼──────────────────────────┼────────────┼──────────────┼────────────┼───────────┤
│ 70300344-e3f3-4830-9b40-bec9381b1799 │ ft-dua-americas-prod       │ 2026-12-08T05:30:07.596Z │ production │              │ 0          │ 8192      │
├──────────────────────────────────────┼────────────────────────────┼──────────────────────────┼────────────┼──────────────┼────────────┼───────────┤
│ 585b52ea-a8e2-4f19-9c44-7c9d516897c6 │ ft-dua-apac-prod           │ 2026-12-08T05:30:04.451Z │ production │              │ 0          │ 8192      │
├──────────────────────────────────────┼────────────────────────────┼──────────────────────────┼────────────┼──────────────┼────────────┼───────────┤
│ 5d6d7e37-96ed-4cd1-afbe-c6bfdc8e3c1d │ ft-dua-emea-prod           │ 2026-12-08T05:30:00.657Z │ production │              │ 0          │ 8192      │
├──────────────────────────────────────┼────────────────────────────┼──────────────────────────┼────────────┼──────────────┼────────────┼───────────┤
│ f64077c2-d64c-47ff-83a5-444e94c9ad52 │ ft-directory-audit-prod    │ 2026-12-08T05:29:56.932Z │ production │              │ 0          │ 8192      │
├──────────────────────────────────────┼────────────────────────────┼──────────────────────────┼────────────┼──────────────┼────────────┼───────────┤
│ d153ce0f-3477-4083-9c8b-2b45c3ea0886 │ ft-dua-americas-staging    │ 2026-12-08T05:29:53.152Z │ production │              │ 0          │ 8192      │
├──────────────────────────────────────┼────────────────────────────┼──────────────────────────┼────────────┼──────────────┼────────────┼───────────┤
│ d6aa008b-ba36-4635-8f3b-49a902d759d1 │ ft-dua-apac-staging        │ 2026-12-08T05:29:49.738Z │ production │              │ 0          │ 8192      │
├──────────────────────────────────────┼────────────────────────────┼──────────────────────────┼────────────┼──────────────┼────────────┼───────────┤
│ c2abbdfa-4fd5-44db-85d6-8b577f2dad6f │ ft-dua-emea-staging        │ 2026-12-08T05:29:45.780Z │ production │              │ 0          │ 8192      │
├──────────────────────────────────────┼────────────────────────────┼──────────────────────────┼────────────┼──────────────┼────────────┼───────────┤
│ f921eb33-90af-4b8c-8dfe-455964d6985f │ ft-directory-audit-staging │ 2026-12-08T05:29:42.054Z │ production │              │ 0          │ 8192      │
└──────────────────────────────────────┴────────────────────────────┴──────────────────────────┴────────────┴──────────────┴────────────┴───────────┘

 ⛅️ wrangler 4.114.0 (update available 4.171.1)
───────────────────────────────────────────────
Listing buckets...
name:           ft-content-cache-prod
creation_date:  2026-12-08T05:30:14.302Z

name:           ft-content-cache-staging
creation_date:  2026-12-08T05:30:11.089Z
```

---

## 2. `environments.json` Verification

- Preserved `environments.{staging,production}.d1.directoryAudit` and `environments.{staging,production}.d1.shards` unchanged.
- Added `environments.{staging,production}.d1Ids` containing all 8 distinct D1 UUIDs matching the provisioned databases on `5732073e8e2929e69b8ee7b47b5734fb`.
- Verified via `tests/purity-and-config.test.ts` that all 8 UUIDs are distinct, non-empty, valid UUIDs and `cloudflare.accountId === "5732073e8e2929e69b8ee7b47b5734fb"`.

---

## 3. `@final-third/shard-router` Package & Verification Summary

- Implemented pure functional TypeScript in `packages/shard-router/src/{types.ts,router.ts,index.ts}` with zero runtime dependencies, zero dependency on `@final-third/errors`, and zero `Date.now()` / `new Date` / `Math.random()` / `fetch` usage.
- **Vitest Suite (`pnpm --filter @final-third/shard-router test`):**
  - `tests/shard-router.test.ts`: **65 passed** (`REGION_SHARDS`, `normalizeLongitude` antimeridian/wrap & `-0` -> `+0` & finite validation, `shardForLongitude` boundaries & 6 canonical world cities, `prefixForShard`, `makeDuaId` & `shardFromDuaId` O(1) prefix validation and malformed/non-string rejection, `resolveShardBinding`, `assertNever`)
  - `tests/purity-and-config.test.ts`: **2 passed** (static source purity & zero runtime dependencies; `environments.json` 8-UUID distinctness & account pinning)
  - **Total:** `2` test files, **`67 passed (67)`**
- **Package & Repo Checks:**
  - `pnpm --filter @final-third/shard-router typecheck`: passed
  - `pnpm --filter @final-third/shard-router build`: passed
  - `pnpm check:all && pnpm build`: passed (`check:version-drift`, `check:wiki-links`, `check:bloat`, `lint`, `typecheck`, `test`, `build`)
