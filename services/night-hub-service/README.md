# `@final-third/night-hub-service`

Private Cloudflare Worker RPC service (`NightHubService` `WorkerEntrypoint`) and regional SQLite Durable Objects (`NightBandHub` instances `hub-emea`, `hub-apac`, `hub-americas`) powering live Night Watch globe presence and anonymized comet arcs for The Final Third / Thuluth.

## Architecture & Invariants

- **Private RPC only (`workers_dev: false`):** Direct HTTP requests to the default Worker handler fail closed with `503 UPSTREAM_UNAVAILABLE`. `public-gateway` connects via service binding `NIGHT_HUB_SERVICE` (`NightHubService` entrypoint).
- **Regional Durable Objects (`hub-emea`, `hub-apac`, `hub-americas`):** Uses SQLite-backed Durable Objects (`new_sqlite_classes: ["NightBandHub"]`) and the WebSocket Hibernation API (`this.ctx.acceptWebSocket` + `serializeAttachment` / `deserializeAttachment`).
- **Zero plaintext or PII:** WebSocket attachments, SQLite `recent_arcs` rows (ring buffer capped at 12 per hub), and live broadcast frames hold only coarse city labels, coarse coordinates, shard names, arc type (`dua` | `ameen`), and timestamps.

## Commands

```bash
pnpm --filter @final-third/night-hub-service run types
pnpm --filter @final-third/night-hub-service run typecheck
pnpm --filter @final-third/night-hub-service run test
```
