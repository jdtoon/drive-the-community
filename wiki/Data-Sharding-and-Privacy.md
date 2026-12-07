# Data Sharding, Privacy & Retention Policy

## 1. Horizontal D1 Sharding (`@final-third/shard-router`)
- **Ceiling awareness:** D1 per-database limit is **500 MB on Free** and **10 GB on Paid**. Designing horizontally from Day 1 avoids any migration cliff.
- **Shard key:** `region_band` (`emea` | `apac` | `americas`), derived deterministically from the sender's coarse longitude band (`americas`: `[-180, -30)`, `emea`: `[-30, 60)`, `apac`: `[60, 180]`).
- **Immutable shard pinning:** Every dua ID encodes its shard prefix (`emea_<ulid>`, `apac_<ulid>`, `amer_<ulid>`). All subsequent lookups, Ameen records, receipt checks, flags, and sender deletes route directly to that exact shard in `O(1)` without querying a directory table.
- **Single-shard consistency:** A dua row, its `ameen_receipts` deduplication table, and its status transitions live on **one single shard** — zero cross-shard transactions.
- **Directory & Audit DB (`directory-audit-db`):** Separate small D1 storing immutable moderation & release audit events, operational controls (region slow-mode/pause), and coarse aggregate city pulse snapshots.

## 2. Privacy by Construction
| Data Element | Stored? | Rule |
|---|---|---|
| User accounts, emails, names, passwords | **Never** | Public PWA is 100% accountless. |
| Exact GPS coordinates / IP addresses | **Never in DB** | City snaps to coarse city/region centroid (`lat`/`lon` rounded to city table). Rate-limit keys use ephemeral salted hashes only. |
| Private receipt token | **Hash only** | Raw 256-bit random token lives only in sender's browser / exported link; D1 stores `SHA-256(token)`. |
| Approved dua text (≤180 chars) | **Ephemeral (48h)** | Stored on its regional shard; auto-expires from active rotation after 48 hours and can be hard-deleted immediately by the sender. |
| Soft-rejected / spam / crisis text | **Never in plaintext** | Discarded in memory immediately after classification; Audit DB records only `SHA-256(normalized_text)`, reason code, rule/model version, shard, and timestamp. |
| Borderline flagged item awaiting Ops | **Temporary** | Held hidden from public until moderator resolves; deleted upon removal, keeping only the immutable metadata audit row. |

## 3. Data Retention Schedule
- **Active duas & Ameen deduplication rows:** Expired from public visibility at **48 hours**, purged by scheduled cleanup after **7 days** (while sender's private count summary can expire cleanly after 7 days).
- **Immutable Ops & release audit events:** Retained for accountability across the buildathon and post-submission evaluation window (containing zero PII and zero rejected plaintext).
- **Private Ops PWA browser cache:** Zero sensitive API data cached (`Cache-Control: no-store`, isolated service-worker scope).
