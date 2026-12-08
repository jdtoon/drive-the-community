# `@final-third/content-service`

Private Cloudflare Worker RPC service (`ContentService` `WorkerEntrypoint`) providing optional, read-only Qiyam passages (Quran Foundation + curated Prophetic night duas) and optional LaunchGood Ramadan charity links with R2 read-through caching and bundled offline fallbacks.

## Architecture & Invariants

- **Private RPC only (`workers_dev: false`):** No public HTTP routes. Direct `fetch()` requests fail closed with `503 UPSTREAM_UNAVAILABLE`.
- **100% Accountless & Read-Only:** Zero Quran ID, zero OAuth/user tokens, and zero payment handling (LaunchGood links open outbound only).
- **R2 Read-Through & Zero-Failure Fallback:**
  - `qiyam/passages-v1.json` cached for 24h (`86_400_000` ms).
  - `charity/campaigns-v1.json` cached for 1h (`3_600_000` ms).
  - Precedence: Fresh R2 (`r2_cache`) -> Live upstream (`live`, 3s timeout) -> Stale R2 (`r2_cache`) -> Bundled curated fallback (`bundled_fallback` / `fallback`). R2 or upstream errors never fail RPC callers.

## Commands

```bash
pnpm --filter @final-third/content-service run types
pnpm --filter @final-third/content-service run typecheck
pnpm --filter @final-third/content-service run test
```
