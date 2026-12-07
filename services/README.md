# Cloudflare Worker Services (`services/`)

Capability-oriented Cloudflare Workers pinned to Account `5732073e8e2929e69b8ee7b47b5734fb` (`compatibility_date: 2026-12-07`, `observability.enabled: true`, `observability.traces.enabled: true`).

- `services/public-gateway` (`C3`) — Browser HTTP/WS entrypoint for `apps/public-pwa`
- `services/ops-gateway` (`C3`, `M3`) — Cloudflare-Access-gated entrypoint for `apps/ops-pwa` (`Cache-Control: no-store`)
- `services/dua-service` (`E2`) — Private RPC owner of the 3 regional D1 shards (`emea`, `apac`, `americas`)
- `services/guardian-service` (`M2`) — Private RPC owner of `directory-audit-db` and Workers AI Adab classification
- `services/night-hub-service` (`E3`) — Regional SQLite Durable Objects (`NightBandHub` × 3 shards) with WebSocket Hibernation
- `services/content-service` (`E4`) — Optional read-only Quran Foundation & LaunchGood API adapters cached in R2
