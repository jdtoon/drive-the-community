# Evidence Proof — `V3` (#31)

- **Issue:** [#31](https://github.com/jdtoon/drive-the-community/issues/31) — Accessibility, keyboard navigation, aria-live, reduced-motion & offline PWA verification
- **Environment:** Live Cloudflare Staging (`Account 5732073e8e2929e69b8ee7b47b5734fb`) + Local built preview (`http://127.0.0.1:4179`) for offline SW fix verification
  - Public PWA: `https://final-third-public-pwa-staging.drivethecommunity.workers.dev`
  - Private Ops PWA: `https://final-third-ops-pwa-staging.drivethecommunity.workers.dev`
- **Tested Staging Commit SHA:** `33b6f4b` (`Deploy Staging` run `48350710006`)
- **Branch:** `verify/v3-a11y-offline-staging`
- **Release / Version:** `v0.1.0`

## Verification Summary
- **Horizontal overflow (`scrollWidth > clientWidth`):** `0px` across all 6 Public PWA routes (`/`, `/compose`, `/watch`, `/my-duas`, `/qiyam`, `/share`) at `320×568`, `390×844`, and `1280×800`.
- **Keyboard-only navigation & visible focus rings:**
  - Verified `Tab`, `Shift+Tab`, `Enter`, and `Escape` across all 6 Public PWA routes with `0` keyboard traps.
  - Every focused interactive element (`8/8` sampled per route) rendered a visible `2px solid` focus ring.
  - Verified 3D Celestial Globe `<canvas role="application" tabindex="0">` keyboard controls (`ArrowRight`, `ArrowLeft`, `Home`) rotated the globe (`163°` → `-141°` longitude) and announced updates via `aria-live="polite"`.
  - Verified `/watch` Flag modal opens via `Enter` and closes cleanly via `Escape`.
- **`aria-live` announcements:**
  - **Night Watch (`/watch`):** Keyboard `Enter` on `Say Ameen` announced `"Ameen sent — And for you the same. وَلَكَ بِمِثْلٍ"` via `aria-live="polite"`.
  - **Private Dua Composer (`/compose`):** Keyboard-submitted PII soft-rejection announced `"A gentle note: To protect your privacy, please remove phone numbers, email addresses, or financial details before sharing. Nothing was saved..."` via `aria-live="polite"`.
- **WCAG 2.1 AA contrast audit (computed foreground vs effective background):**
  - Brand header link: `17.75:1`
  - Primary heading (`h1`): `16.86:1`
  - Selected category pill: `15.47:1`
  - Unselected category pills: `10.69:1`
  - Adab rewrite guidance text: `9.40:1`
  - Primary CTA button (`Send dua`): `8.97:1`
  - Secondary helper copy: `6.48:1`
  - Zero WCAG AA (`4.5:1`) contrast violations.
- **`prefers-reduced-motion: reduce`:**
  - Verified `window.matchMedia('(prefers-reduced-motion: reduce)').matches === true` in Playwright MCP emulation; 3D globe continuous rotation & breathing animations paused gracefully.
- **Offline PWA shell reload & bug fix (`apps/public-pwa/src/service-worker.ts`):**
  - **Bug uncovered on staging:** Cloudflare Workers Static Assets redirects `/index.html` → `/`, so precaching `/index.html` stored a `redirected: true` `Response` which Chromium rejected on offline navigation (`net::ERR_FAILED`).
  - **Fix applied:** Updated `handleNavigationRequest` in `apps/public-pwa/src/service-worker.ts` to prefer `cache.match("/")` before `cache.match("/index.html")` and strip `redirected` via a clean `new Response(...)` wrapper if needed.
  - **Verified offline reload (`navigator.onLine === false`, `390×844`):** Both `/qiyam` (`"Quiet Qiyam"`, `1124` chars of bundled verses/duas, `0px` overflow) and `/` (3D globe canvas rendered, `0px` overflow) loaded cleanly offline.
- **Private Ops PWA isolation:**
  - Verified `final-third-ops-pwa-staging.drivethecommunity.workers.dev` redirects unauthenticated requests to Cloudflare Access (`drivethecommunity.cloudflareaccess.com`) and `caches.keys()` is `[]` (`0` cached `/ops/api/*` payloads).
- **Static & build gates:** `pnpm check:all && pnpm build` exited `0` (all static checks, Biome lint, workspace `tsc`/`svelte-check`, and Vitest suites green).

## Captured Redacted Screenshots
- [home-focus-globe-1280.png](./home-focus-globe-1280.png) — 3D Celestial Globe focused with `2px` focus ring & keyboard rotation at `1280×800`
- [home-reduced-motion-1280.png](./home-reduced-motion-1280.png) — Home under `prefers-reduced-motion: reduce` at `1280×800`
- [compose-aria-live-390.png](./compose-aria-live-390.png) — `/compose` keyboard PII soft-reject `aria-live="polite"` at `390×844`
- [watch-aria-live-390.png](./watch-aria-live-390.png) — `/watch` keyboard Ameen ripple `aria-live="polite"` at `390×844`
- [qiyam-offline-390.png](./qiyam-offline-390.png) — `/qiyam` offline reload (`navigator.onLine === false`, bundled night verses) at `390×844`
- [home-offline-390.png](./home-offline-390.png) — `/` offline reload (`navigator.onLine === false`, 3D globe shell) at `390×844`
