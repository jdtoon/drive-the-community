# ADR-001: Cloudflare Platform, Account Pinning & Service Rationale

- **Status:** Accepted (entitlements & billing tier to be verified in `C1`)
- **Date:** 2026-12-07

## Decision
Host 100% of application workloads, static assets, databases, object cache, real-time sockets, edge AI inference, and moderator authentication on **Cloudflare**, pinned exclusively to **`Drivethecommunity@junaidd.com's Account` (`5732073e8e2929e69b8ee7b47b5734fb`)**. Staging and production environments remain strictly isolated.

## Why Each Cloudflare Product Is Needed
1. **Workers Static Assets:** Hosts `apps/public-pwa` and `apps/ops-pwa` as two completely separate origins with independent manifests, service-worker scopes, and cache policies.
2. **Workers + Service-Binding RPC (`WorkerEntrypoint`):** Enforces capability isolation so internal services (`dua-service`, `guardian-service`, `night-hub-service`, `content-service`) have no public routes and accept only typed RPC calls.
3. **D1 (Horizontal Shards + Directory/Audit):** Serverless SQLite per region (`emea`, `apac`, `americas`) plus `directory-audit-db`, staying well below per-DB ceilings (500 MB Free / 10 GB Paid) with D1 Time Travel recovery.
4. **SQLite Durable Objects (`new_sqlite_classes`):** Three regional `NightBandHub` instances using WebSocket Hibernation to fan out live anonymous city beacons and great-circle Dua/Ameen arc events without a global bottleneck.
5. **Workers AI:** Fast server-side Adab & safety classification inside `guardian-service` with zero third-party AI vendor keys or egress latency.
6. **R2:** Caches normalized Quran Foundation passages and LaunchGood campaign snapshots so upstream hiccups never affect users or judges.
7. **Cloudflare Access:** Zero-trust authentication gate in front of `apps/ops-pwa` and `services/ops-gateway`, with server-side JWT `aud`/`iss` verification.
8. **Workers Logs & Traces:** `observability.enabled = true` and `observability.traces.enabled = true` on every Worker, with scrubbed structured JSON logs.

## Account Caution
`wrangler whoami` shows two similarly named accounts (`Drive The Community` = `dfd8...` vs `Drivethecommunity@junaidd.com's Account` = `5732073e8e2929e69b8ee7b47b5734fb`). Every Wrangler config, deploy script, and CI workflow MUST pin `5732073e8e2929e69b8ee7b47b5734fb`.
