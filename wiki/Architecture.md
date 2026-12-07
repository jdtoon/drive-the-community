# System Architecture — The Final Third

Modeled directly on `C:\dev\mysentinel`: capability-oriented Cloudflare Workers, private `WorkerEntrypoint` service-binding RPC, horizontal D1 sharding, regional SQLite Durable Objects, two isolated SvelteKit PWAs, and pure functional TypeScript packages.

## Topology

```mermaid
flowchart LR
  PublicPWA["apps/public-pwa (Workers Static Assets)"] --> PublicGW["services/public-gateway"]
  OpsPWA["apps/ops-pwa (Workers Static Assets)"] --> Access["Cloudflare Access"] --> OpsGW["services/ops-gateway"]

  PublicGW -->|"Service-Binding RPC"| DuaSvc["services/dua-service"]
  PublicGW -->|"Service-Binding RPC"| GuardSvc["services/guardian-service"]
  PublicGW -->|"WebSocket / RPC"| HubSvc["services/night-hub-service (Regional SQLite DOs)"]
  PublicGW -->|"Service-Binding RPC"| ContentSvc["services/content-service"]

  OpsGW -->|"Service-Binding RPC"| GuardSvc
  OpsGW -->|"Service-Binding RPC"| DuaSvc

  GuardSvc -->|"Workers AI"| AI["Cloudflare Workers AI"]
  GuardSvc -->|"D1"| AuditDB["D1: directory-audit-db"]
  DuaSvc -->|"Shard Router"| EMEA["D1: dua-shard-emea"]
  DuaSvc -->|"Shard Router"| APAC["D1: dua-shard-apac"]
  DuaSvc -->|"Shard Router"| AMER["D1: dua-shard-americas"]
  ContentSvc -->|"R2"| CacheR2["R2: content-cache"]
  ContentSvc -->|"Optional Read-Only HTTPS"| ExtAPIs["Quran Foundation API & LaunchGood API"]
```

## Service Boundaries & Ownership
1. **`services/public-gateway`**: Only browser-facing API/WebSocket entrypoint for `apps/public-pwa`. Handles CORS, per-IP/session rate limiting, request schema validation, WebSocket upgrades to regional `NightBandHub` DOs, and typed RPC calls. Owns no database.
2. **`services/ops-gateway`**: Only browser-facing API entrypoint for `apps/ops-pwa`. Validates Cloudflare Access JWT (`aud` + `iss` + role claim) on every request, enforces `Cache-Control: no-store`, and proxies privileged RPC methods to `guardian-service` and `dua-service`.
3. **`services/dua-service`** *(private RPC only)*: Owns the 3 regional D1 shards (`emea`, `apac`, `americas`). Handles dua creation, SHA-256 private receipt verification, idempotent Ameens, community flagging, immediate sender delete, and 48h expiry filtering.
4. **`services/guardian-service`** *(private RPC only)*: Owns `directory-audit-db` and the Workers AI binding. Executes deterministic `@final-third/adab-rules` → Workers AI classification → immutable audit logging → Ops review queue transitions and emergency slow-mode/pause flags.
5. **`services/night-hub-service`** *(private RPC + WS upgrade)*: Hosts 3 regional SQLite Durable Objects (`hub-emea`, `hub-apac`, `hub-americas`) using WebSocket Hibernation to track ephemeral anonymous city counts and broadcast real-time Dua & Ameen great-circle arc events.
6. **`services/content-service`** *(private RPC only)*: Owns `content-cache` R2 bucket. Fetches & normalizes optional read-only Quran Foundation night passages and LaunchGood campaigns with R2 caching and bundled static fallbacks.

## Related ADRs
- [ADR-001: Cloudflare Platform & Account Pinning](./ADRs/001-cloudflare-platform.md)
- [ADR-002: Horizontal D1 Sharding & Regional DOs](./ADRs/002-horizontal-d1-sharding.md)
- [ADR-003: AI Adab Guardian, Crisis Intercept & Privacy](./ADRs/003-ai-adab-guardian-and-privacy.md)
