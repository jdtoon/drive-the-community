# Verification Proof — `C4` (Issue #13)

- **Account:** Cloudflare `5732073e8e2929e69b8ee7b47b5734fb` only (`compatibility_date: 2026-12-07`, observability + traces on).
- **Branch:** `feat/c4-pwa-origins` · **Date:** 2026-12-08
- **Stack:** SvelteKit 2.70.4 + Svelte 5.60.2, `adapter-static` (SPA fallback), Workers Static Assets + thin Worker (`worker/index.ts`) that routes the gateway prefix to a service binding and hardens headers. Both consume `@final-third/design-tokens` and `@final-third/ui`.

## Staging origins (deployed with `wrangler deploy --env staging`)

| App | URL | Gateway binding |
| --- | --- | --- |
| public-pwa | https://final-third-public-pwa-staging.drivethecommunity.workers.dev | `PUBLIC_GATEWAY` → `final-third-public-gw-staging` |
| ops-pwa | https://final-third-ops-pwa-staging.drivethecommunity.workers.dev | `OPS_GATEWAY` → `final-third-ops-gw-staging` |

## Manifests (live, distinct)

- public: `name "The Final Third"`, `short_name "Final Third"`, `id "/"`
- ops: `name "Final Third Ops"`, `short_name "FT Ops"`, `id "/ops"`
- Origins differ, so service-worker scopes and caches are fully separate; each SW namespaces its cache (`ft-public-shell-*` / `ft-ops-shell-*`). Ops SW bypasses `/ops/api/*` and wipes all caches on `ft-ops-signout`.

## Live response headers (captured with `Invoke-WebRequest`)

| Request | Status | Referrer-Policy | Cache-Control | Other |
| --- | --- | --- | --- | --- |
| public `/` | 200 | `no-referrer` | `public, must-revalidate, max-age=0` | `nosniff`, `X-Frame-Options: DENY`, CSP `frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'` |
| public `/manifest.webmanifest` | 200 | `no-referrer` | `public, must-revalidate, max-age=0` | `application/manifest+json` |
| public `/api/globe/snapshot` | 503 (gateway reached; upstream services not yet implemented) | `no-referrer` | — | `nosniff` |
| ops `/` | 200 | `no-referrer` | **`no-store`** | `nosniff`, `DENY`, CSP as above |
| ops `/manifest.webmanifest` | 200 | `no-referrer` | **`no-store`** | |
| ops `/ops/api/queue` | **401** (ops gateway, unauthenticated) | `no-referrer` | **`no-store`** | `nosniff` |

Prerendered `index.html` additionally carries a SvelteKit hash-mode CSP `<meta>` (default-src/script-src `'self'`).

## Checks

- `svelte-check`: 0 errors, 0 warnings in both apps.
- `pnpm build` (both apps): green. Vitest: 5/5 per app (manifest isolation, headers, SW bypass, worker routing, account pin).
- `pnpm check:all && pnpm build`: see CI Verify on the PR.

## Notes

- Cloudflare Access in front of the ops origin is not configured by this ticket; the ops shell is a placeholder until M3.
- No redaction needed: no tokens or user data captured.
