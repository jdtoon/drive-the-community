# Verification Proof — `E3` (Issue #17)

- **Issue:** [#17](https://github.com/jdtoon/drive-the-community/issues/17) — `[E3] Build services/night-hub-service (3 regional SQLite Durable Objects hub-emea, hub-apac, hub-americas with WebSocket Hibernation)`
- **Account Pinning:** Cloudflare Account `5732073e8e2929e69b8ee7b47b5734fb` (`compatibility_date: "2026-12-07"`, `workers_dev: false` across top-level, `env.staging`, and `env.production`, `observability.enabled: true`, `observability.logs.enabled: true`, `observability.traces.enabled: true`)
- **Service Package:** `@final-third/night-hub-service@0.1.0` (`services/night-hub-service`)
- **Related Contract Updates:** `@final-third/rpc-types` (`globeRecentArcSchema` & optional `recentArcs` on `globePresenceSnapshotSchema`), `@final-third/public-gateway` (`?region=` fallback normalization to `?shard=` on `/api/globe/ws` preserving coarse city params)
- **Branch:** `feat/e3-night-hub-service`
- **Date Verified:** 2026-12-08
- **Environment & Tooling:** Local `workerd` (`wrangler 4.114.0`) + Node `node:sqlite` DO harness, `Vitest v3.1.4`, `zod 4.6.7`, `TypeScript 5.8.3`, `Biome 2.4.15`

> **Redaction Note:** All IDs, coordinates, and transcripts below are synthetic and redacted. Zero dua plaintext, receipt tokens, or personal identifiers are stored in DO SQLite, WebSocket attachments, or broadcast payloads.

---

## 1. `wrangler types`, TypeScript & Static Gates

`services/night-hub-service/wrangler.jsonc` configures `NIGHT_BAND_HUB` (`NightBandHub`, `new_sqlite_classes: ["NightBandHub"]`) explicitly across top-level default, `env.staging`, and `env.production` with `workers_dev: false` and observability logs/traces enabled.

```pwsh
pnpm --filter @final-third/night-hub-service run types
pnpm --filter @final-third/night-hub-service run typecheck
```

```text
$ wrangler types && tsc --noEmit
 ⛅️ wrangler 4.114.0
───────────────────────────────────────────────
Generating project types...

interface __BaseEnv_Env {
  NIGHT_BAND_HUB: DurableObjectNamespace<import("./src/index").NightBandHub>;
}
declare namespace Cloudflare {
  interface GlobalProps {
    mainModule: typeof import("./src/index");
    durableNamespaces: "NightBandHub";
  }
  interface StagingEnv {
    NIGHT_BAND_HUB: DurableObjectNamespace<import("./src/index").NightBandHub>;
  }
  interface ProductionEnv {
    NIGHT_BAND_HUB: DurableObjectNamespace<import("./src/index").NightBandHub>;
  }
  interface Env extends __BaseEnv_Env {}
}
interface Env extends __BaseEnv_Env {}

Generating runtime types...
✨ Types written to worker-configuration.d.ts
```

- `pnpm check:version-drift`: `OK (all manifests pinned at v0.1.0)`
- `pnpm check:wiki-links`: `OK (22 markdown files verified)`
- `pnpm check:bloat`: `OK (181 source files <= 600 lines)`
- `pnpm check:raw-hex`: `OK (26 UI files, 0 raw hex or native dialogs)`
- `pnpm lint` (`biome check .`): `Checked 239 files in 731ms. No fixes applied.`
- `pnpm typecheck`: All `14` workspace projects passed (`tsc --noEmit`, `svelte-check` `0` errors/`0` warnings, `wrangler types`)
- `pnpm build`: All `14` workspace projects built cleanly

---

## 2. Staging Deploy Orchestration Dry-Run (`deploy-env.mjs`)

```pwsh
$env:CLOUDFLARE_ACCOUNT_ID = "5732073e8e2929e69b8ee7b47b5734fb"
node ./scripts/deploy-env.mjs --env staging --dry-run
```

```text
[deploy-env] [dry-run] Environment: staging
[deploy-env] [dry-run] Account ID: 5732073e8e2929e69b8ee7b47b5734fb
[deploy-env] [dry-run] Step 1 (Placeholders): check final-third-dua-staging, final-third-guardian-staging, final-third-night-hub-staging, final-third-content-staging via Cloudflare API; deploy workers_dev=false stubs only if missing
[deploy-env] [dry-run] Step 2 (D1 directoryAudit): ft-directory-audit-staging -> APPLY
[deploy-env] [dry-run] Step 2 (D1 emea): ft-dua-emea-staging -> APPLY
[deploy-env] [dry-run] Step 2 (D1 apac): ft-dua-apac-staging -> APPLY
[deploy-env] [dry-run] Step 2 (D1 americas): ft-dua-americas-staging -> APPLY
[deploy-env] [dry-run] Step 3 (Service dua-service): DEPLOY
[deploy-env] [dry-run] Step 3 (Service guardian-service): DEPLOY
[deploy-env] [dry-run] Step 3 (Service night-hub-service): DEPLOY
[deploy-env] [dry-run] Step 4 (Gateway public-gateway / final-third-public-gw-staging): DEPLOY
[deploy-env] [dry-run] Step 4 (Gateway ops-gateway / final-third-ops-gw-staging): DEPLOY
[deploy-env] [dry-run] Step 5 (PWA public-pwa / final-third-public-pwa-staging): BUILD & DEPLOY
[deploy-env] [dry-run] Step 5 (PWA ops-pwa / final-third-ops-pwa-staging): BUILD & DEPLOY
```

---

## 3. Live Local `workerd` (`wrangler dev`) Multi-Client WebSocket Transcript

Booted 4 connected local `workerd` workers sharing `--persist-to .wrangler/state` (`night-hub-service :18791`, `dua-service :18792`, `guardian-service :18793`, `public-gateway :18787`) and verified live multi-client WebSocket upgrades (`?shard=` and `?region=`), initial `snapshot` frames, `ping`/`pong`, `POST /api/duas` -> `dua` arc delivery, `POST /api/duas/:id/ameen` -> `ameen` arc delivery, disconnect presence decrements, and zero plaintext leakage:

- **Measured End-to-End Latencies (all well under `< 200ms` SLA):**
  - WebSocket `ping` -> `pong` RTT: **`9.26ms`**
  - `POST /api/duas` -> live `dua` arc WS delivery: HTTP `84.89ms`; Client A (`emea` / Makkah) **`78.78ms`**, Client B (`americas` / New York) **`79.06ms`**, Client C (`emea` / Cairo) **`78.91ms`**
  - `POST /api/duas/:id/ameen` -> live `ameen` arc WS delivery: HTTP `33.71ms`; Client A (`emea` / Makkah) **`27.95ms`**, Client B (`americas` / New York) **`29.09ms`**, Client C (`emea` / Cairo) **`28.43ms`**

```text
[GATE1-WS] health: {"status":"ok","service":"public-gateway","version":"0.1.0","env":"local"}
[GATE1-WS] non_upgrade_400: {"status":400,"code":"VALIDATION_ERROR"}
[GATE1-WS] bad_shard_400: {"status":400,"code":"SHARD_ROUTING_ERROR"}
[GATE1-WS] clientA_snapshot: {"kind":"snapshot","totalLightsAwake":1,"activeCitiesCount":1,"beacons":[{"cityLabel":"Makkah","shard":"emea","lat":21.4225,"lon":39.8262,"activeCount":1}]}
[GATE1-WS] clientB_snapshot_americas: {"kind":"snapshot","totalLightsAwake":1,"activeCitiesCount":1,"beacons":[{"cityLabel":"New York","shard":"americas","lat":40.7128,"lon":-74.006,"activeCount":1}]}
[GATE1-WS] clientA_presence_increment: {"totalLightsAwake":2,"activeCitiesCount":2,"beacons":[{"cityLabel":"Cairo","shard":"emea","lat":30.0444,"lon":31.2357,"activeCount":1},{"cityLabel":"Makkah","shard":"emea","lat":21.4225,"lon":39.8262,"activeCount":1}]}
[GATE1-WS] ping_pong: {"pingLatencyMs":9.26,"pong":{"kind":"pong","ts":"2026-12-08T13:01:21.536Z"}}
[GATE1-WS] global_snapshot_3_clients: {"status":200,"totalLightsAwake":3,"activeCitiesCount":3,"beacons":[{"cityLabel":"Cairo","shard":"emea","lat":30.0444,"lon":31.2357,"activeCount":1},{"cityLabel":"Makkah","shard":"emea","lat":21.4225,"lon":39.8262,"activeCount":1},{"cityLabel":"New York","shard":"americas","lat":40.7128,"lon":-74.006,"activeCount":1}]}
[GATE1-WS] live_dua_arc_delivery: {"duaId":"emea_<redacted-id>","shard":"emea","arc":{"type":"dua","fromCity":"Makkah","fromLat":21.4225,"fromLon":39.8262,"toCity":"Cairo","toLat":30.0444,"toLon":31.2357,"ts":"2026-12-08T13:01:21.595Z"},"latenciesMs":{"httpRoundTripMs":84.89,"clientA_e2eMs":78.78,"clientB_e2eMs":79.06,"clientC_e2eMs":78.91}}
[GATE1-WS] live_ameen_arc_delivery: {"duaId":"emea_<redacted-id>","ameenCount":1,"arc":{"type":"ameen","fromCity":"New York","fromLat":40.7128,"fromLon":-74.006,"toCity":"Makkah","toLat":21.4225,"toLon":39.8262,"ts":"2026-12-08T13:01:21.676Z"},"latenciesMs":{"httpRoundTripMs":33.71,"clientA_e2eMs":27.95,"clientB_e2eMs":29.09,"clientC_e2eMs":28.43}}
[GATE1-WS] zero_plaintext_ws_check: {"leakedPlaintext":false}
[GATE1-WS] clientA_presence_decrement_after_clientC_close: {"totalLightsAwake":1,"activeCitiesCount":1,"beacons":[{"cityLabel":"Makkah","shard":"emea","lat":21.4225,"lon":39.8262,"activeCount":1}]}
[GATE1-WS] global_snapshot_after_clientC_close: {"totalLightsAwake":2,"activeCitiesCount":2,"recentArcsCount":2,"beacons":[{"cityLabel":"Makkah","shard":"emea","lat":21.4225,"lon":39.8262,"activeCount":1},{"cityLabel":"New York","shard":"americas","lat":40.7128,"lon":-74.006,"activeCount":1}],"topRecentArcs":[{"type":"ameen","fromCity":"New York","fromLat":40.7128,"fromLon":-74.006,"toCity":"Makkah","toLat":21.4225,"toLon":39.8262,"ts":"2026-12-08T13:01:21.676Z"},{"type":"dua","fromCity":"Makkah","fromLat":21.4225,"fromLon":39.8262,"toCity":"Cairo","toLat":30.0444,"toLon":31.2357,"ts":"2026-12-08T13:01:21.595Z"}]}
[GATE1-WS] global_snapshot_after_all_closed: {"totalLightsAwake":0,"activeCitiesCount":0,"recentArcsCount":2}
[GATE1-WS] ALL CHECKS PASSED
```

---

## 4. Automated Vitest Suites & Workspace Totals

| Suite | Test File(s) | Result | Key Invariants Verified |
|---|---|---|---|
| `@final-third/night-hub-service` (`DO & Hibernation`) | `tests/night-hub-do.test.ts` | **4 / 4 passed** | 2-client WS `dua`/`ameen` broadcast + close count decrement, DO eviction/hibernation reconstruction via `deserializeAttachment()`, `ping`/`presence`/malformed/oversized frame handling, 12-item `recent_arcs` SQLite ring buffer & field stripping |
| `@final-third/night-hub-service` (`Service RPC & Routing`) | `tests/night-hub-service.test.ts` | **4 / 4 passed** | Fail-closed `503 UPSTREAM_UNAVAILABLE` on direct HTTP `fetch()`, `400` validation/shard errors & `?region=` fallback, 3-shard `getByName("hub-" + shard)` routing + merged snapshot cap, coordinate fallback & zero-length peer-city substitution, static purity |
| `@final-third/night-hub-service` (`Challenger Regression`) | `tests/night-hub-challenger.test.ts` | **5 / 5 passed** | Cross-shard fan-out resilience, attachment sanitization, concurrent/edge WebSocket lifecycle & zero-plaintext boundary invariants |
| `@final-third/rpc-types` | `tests/rpc-contracts.test.ts` | **11 / 11 passed** | `globeRecentArcSchema` field stripping + `globePresenceSnapshotSchema` optional `recentArcs` (capped at `36`) |
| `@final-third/public-gateway` | `tests/public-gateway-routes.test.ts`, `tests/public-gateway-middleware.test.ts` | **13 / 13 passed** | `/api/globe/ws` `?shard=` canonical routing, `?region=` normalization & coarse city param forwarding (`400 SHARD_ROUTING_ERROR` precedence) |

- **E3 Service Total (`services/night-hub-service`):** `3` test files, **`13 passed (13)`**
- **Workspace Totals (`pnpm test`):** `32` test files, **`310 passed (310)`**
- **Full Gate (`pnpm check:all && pnpm build`):** **PASS** (exit code `0`)
