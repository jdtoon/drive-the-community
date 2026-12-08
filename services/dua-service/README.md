# `@final-third/dua-service`

Private Cloudflare Worker RPC service (`DuaService` `WorkerEntrypoint`) managing regional D1 shards (`SHARD_EMEA`, `SHARD_APAC`, `SHARD_AMERICAS`) for The Final Third / Thuluth.

## Architecture & Invariants

- **Private RPC only (`workers_dev: false`):** No public HTTP routes. Direct `fetch()` requests fail closed with `503 UPSTREAM_UNAVAILABLE`.
- **Single-shard writes:** Every dua, Ameen deduplication receipt, and community flag lives strictly on its assigned regional D1 shard (`emea` | `apac` | `americas`), verified via `@final-third/shard-router`.
- **Accountless ownership:** Senders prove ownership solely through SHA-256 hashes of opaque 256-bit receipt tokens, verified using constant-time comparison (`timingSafeEqualHex`).
- **Immediate erasure:** Sender deletion sets `status = 'deleted_by_sender'`, scrubs `body = '[deleted]'`, clears coordinates, and excludes the row from the feed and receipt lookups.
- **Idempotent Ameens & auto-hold:** `ameen_receipts` enforces one Ameen per `(dua_id, voter_hash)` and caps distinct `ameen_cities_json` labels at 12. `dua_flags` enforces one flag per `(dua_id, reporter_hash)` and auto-holds at 3 flags.

## Commands

```bash
pnpm --filter @final-third/dua-service run types
pnpm --filter @final-third/dua-service run typecheck
pnpm --filter @final-third/dua-service run test
```
