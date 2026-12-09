# M4 Verification Proof — Ops Emergency Region Controls & Read-Only Judge Audit Showcase

- **Issue:** [#23](https://github.com/jdtoon/drive-the-community/issues/23) (`M4`)
- **Branch:** `feat/m4-ops-emergency-controls`
- **Environment:** Local built previews (`apps/ops-pwa` on `127.0.0.1:4174`, `apps/public-pwa` on `127.0.0.1:4173`) + Playwright MCP Chromium + Vitest (`pnpm check:all && pnpm build`)
- **Release / Version:** `v0.1.0`

## Summary of Verified Invariants

1. **Per-Region Slow-Mode (`0s` / `30s` / `120s`) & Emergency Pause (`guardian-service` + `ops-gateway` + `ops-pwa`):**
   - `region_controls` persists `slow_mode` (`0`, `30`, or `120` seconds) and `paused` (`0` / `1`) per regional shard (`emea`, `apac`, `americas`).
   - Every toggle appends an immutable `control_change` event to `audit_events` (returned by `listAuditEvents` and filterable by `decision=control_change`).
   - `evaluateSubmission` enforces `REGION_PAUSED` and `REGION_SLOW_MODE` immediately with **zero plaintext persisted** in D1.
2. **Read-Only Judge Audit Showcase (`auditor` RBAC Isolation):**
   - `ops-gateway` enforces `requireModeratorRole()` on **all** `/ops/api/*` `POST`, `PUT`, `PATCH`, and `DELETE` requests, returning `403 FORBIDDEN` with `Cache-Control: no-store, no-cache, must-revalidate, private` and zero RPC mutations.
   - `apps/ops-pwa` `/showcase` and `/audit` (when `role === "auditor"`) hide all write buttons (`0` write buttons rendered) while displaying anonymized 24h AI Guardian counts, read-only regional guardrail states, and sanitized SHA-256 `audit_events` rows.
3. **Public PWA Composer Maintenance Banner:**
   - When a region is paused (`REGION_PAUSED`), `/compose` renders a calm maintenance banner (`data-guardian-state="region_paused"`) and preserves the user's draft text untouched.

## Automated Checks

- `pnpm check:all && pnpm build`: **PASS** (`check:version-drift`, `check:wiki-links`, `check:bloat`, `check:raw-hex`, `biome check .`, workspace `typecheck`, workspace `test` including `services/guardian-service/tests/guardian-service.test.ts` and `services/ops-gateway/tests/m4-judge-rbac.test.ts`, and workspace `build`).

## Playwright MCP Browser Matrix

- **Unexpected console errors:** `0` (only the 2 intentional `403` responses from the direct `auditor` write probe)
- **Page errors:** `0`
- **Horizontal overflow:** `0px` across all 9 viewport checks:
  - `ops-moderator-audit` (`/audit`, moderator): `1280×800` (`0px`), `390×844` (`0px`), `320×568` (`0px`)
  - `ops-judge-showcase` (`/showcase`, auditor): `1280×800` (`0px`), `390×844` (`0px`), `320×568` (`0px`)
  - `public-composer-paused` (`/compose`, `REGION_PAUSED`): `390×844` (`0px`), `320×568` (`0px`), `1280×800` (`0px`)
- **Judge write-denial probe on `/showcase`:**
  - `writeButtonsCount`: `0`
  - `PUT /ops/api/controls/emea` → `403` (`Cache-Control: no-store, no-cache, must-revalidate, private`)
  - `POST /ops/api/queue/q_01/decision` → `403` (`Cache-Control: no-store, no-cache, must-revalidate, private`)

## Redacted Screenshots

- [ops-moderator-controls-1280.png](./ops-moderator-controls-1280.png) — Moderator `/audit` after pausing `emea` with live `control_change` (`REGION_PAUSED`) audit row (`1280×800`)
- [ops-moderator-controls-390.png](./ops-moderator-controls-390.png) — Moderator `/audit` mobile layout (`390×844`)
- [ops-judge-showcase-1280.png](./ops-judge-showcase-1280.png) — Read-Only Judge Audit Showcase `/showcase` with `0` write buttons (`1280×800`)
- [ops-judge-showcase-320.png](./ops-judge-showcase-320.png) — Read-Only Judge Audit Showcase narrow mobile (`320×568`)
- [public-composer-paused-390.png](./public-composer-paused-390.png) — Public PWA `/compose` calm regional maintenance banner with draft preserved (`390×844`)
