# ADR-002: Horizontal D1 Sharding & Regional Durable Objects

- **Status:** Accepted
- **Date:** 2026-12-07

## Decision
Partition dua storage horizontally across **3 regional D1 shards** (`emea`, `apac`, `americas`) per environment, paired with **3 matching regional SQLite Durable Objects** (`hub-emea`, `hub-apac`, `hub-americas`).

## Shard Routing Invariant (`@final-third/shard-router`)
- Longitude `[-180, -30)` → `americas` (prefix `amer_`)
- Longitude `[-30, 60)` → `emea` (prefix `emea_`)
- Longitude `[60, 180]` → `apac` (prefix `apac_`)
- Unspecified ("Somewhere on Earth") → defaults to the currently active Last-Third region band at submission time.

## Consistency & Expansion
- Related writes (dua row + SHA-256 receipt token + idempotent `ameen_receipts` + flag status + soft/hard delete) execute strictly on the dua's pinned shard.
- Adding a 4th shard (verified in `C5` via `packages/shard-router/tests/fourth-shard-expansion.test.ts` and documented in [Cloudflare-Deploy-and-Rollback.md](../Runbooks/Cloudflare-Deploy-and-Rollback.md)) assigns only newly created duas to the new shard prefix while existing ID prefixes remain permanently pinned to their original shard — zero data migration required.
