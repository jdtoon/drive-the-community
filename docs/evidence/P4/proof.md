# Verification Proof — `P4` (Issue #27)

- **Issue:** [#27](https://github.com/jdtoon/drive-the-community/issues/27) — `[P4] Build Night Watch Single-Card Ameen Deck (Screen 04) & My Private Duas Drawer (Screen 05)`
- **Environment:** Local `apps/public-pwa` (`http://localhost:5173/watch`, `http://localhost:5173/my-duas`) wired to local gateway contract (`127.0.0.1:8787`)
- **Branch:** `feat/p4-night-watch-and-my-duas`
- **Date Verified:** 2026-12-09
- **Tooling:** Playwright MCP Chromium (`320×568`, `390×844`, `1280×800`), Vitest 3.1.4, Biome, `svelte-check`.

> **Redaction Note:** All test inputs are synthetic. No raw receipt tokens, secrets, or user PII are stored in this proof or screenshots.

## Viewport Matrix (`320px`, `390px`, `1280px`)

| Surface | Viewport | Horizontal Overflow | Key Verification | Screenshot |
| --- | --- | --- | --- | --- |
| Screen 04 (`/watch`) | `320×568` | `0px` | Single card rendered, `>= 44px` tap targets, zero horizontal overflow | [watch-320px.png](./watch-320px.png) |
| Screen 04 (`/watch`) | `390×844` | `0px` | Idempotent Say Ameen (`4 -> 5 -> 5` on double-tap), ripple + `وَلَكَ بِمِثْلٍ` `aria-live="polite"` | [watch-ameen-390px.png](./watch-ameen-390px.png) |
| Screen 04 (`/watch`) | `1280×800` | `0px` | Centered editorial single-card deck, zero feeds | [watch-1280px.png](./watch-1280px.png) |
| Screen 04 Flag Modal | `390×844` | `0px` | Focus-trapped `ModalDialog`, discreet 2-tap report removes card from rotation | [watch-flag-modal-390px.png](./watch-flag-modal-390px.png) |
| Screen 04 Empty State | `390×844` | `0px` | Calm `All Caught Up` state with `Enter Quiet Qiyam` & `Refresh Watch` CTAs | [watch-empty-390px.png](./watch-empty-390px.png) |
| Screen 05 (`/my-duas`) | `320×568` | `0px` | Live Ameen count & cities reached, masked token, `#import=` form | [my-duas-320px.png](./my-duas-320px.png) |
| Screen 05 (`/my-duas`) | `390×844` | `0px` | Live SHA-256 hash lookup (`1 Ameen · 1 city reached · Johannesburg`) | [my-duas-390px.png](./my-duas-390px.png) |
| Screen 05 (`/my-duas`) | `1280×800` | `0px` | Desktop editorial column, masked token (`thl_emea_••••9b3b`) | [my-duas-1280px.png](./my-duas-1280px.png) |
| Screen 05 Delete Modal | `390×844` | `0px` | Accessible `ModalDialog` confirmation (zero native `confirm()`), removes from shard & local vault | [my-duas-delete-modal-390px.png](./my-duas-delete-modal-390px.png) |

## End-to-End Flow Verified

1. **Compose -> Watch -> Ameen -> Live Count -> Delete:**
   - Submitted synthetic healing dua on `/compose` -> approved and stored in `localStorage` vault (`src/lib/storage/receipts.ts`).
   - On `/watch`, verified exactly `1` dua card renders at a time; tapped **Say Ameen** twice -> count incremented once (`4 -> 5 -> 5`) via `X-Device-Session` idempotency; `aria-live="polite"` announced `"Ameen sent — And for you the same. وَلَكَ بِمِثْلٍ"`.
   - Opened `⚑ Flag` modal on card 2, submitted discreet report -> card immediately removed from rotation.
   - Tapped **Say Ameen** on the newly composed dua, advanced to `All Caught Up` empty state.
   - Navigated to `/my-duas` -> SHA-256 receipt hash lookup displayed `1 Ameen · 1 city reached · Johannesburg` with masked token.
   - Opened `Delete Now` modal -> confirmed `Delete Permanently` -> dua removed from server and local vault (`remaining: 0`), `aria-live="polite"` announced `"Dua permanently deleted from the night watch and this device."`.

## Console & Network Hygiene

- **Page errors:** `0`
- **Console errors:** `0`
- **Console warnings:** `0`

## Workspace Gates

- `pnpm check:all` (version-drift, wiki-links, file-bloat, raw-hex, Biome lint, TypeScript/svelte-check, all Vitest suites including `apps/public-pwa/tests/watch-and-my-duas.test.ts`): **PASS**
- `pnpm build`: **PASS**
