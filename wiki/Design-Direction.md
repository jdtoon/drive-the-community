# Design Direction — Locked Identity (*Obsidian Moonstone & Dawn Copper*)

> **Status:** **LOCKED** in Issue [`D1`](https://github.com/jdtoon/drive-the-community/issues/7) (Product Owner sign-off on **7 Dec 2026**)  
> **Selected Direction:** **Direction B — *Obsidian Moonstone & Dawn Copper***  
> **Exploration Artifact:** Interactive 3-direction comparison board in `docs/design/d1-visual-identity-board/` (preview via `node scripts/serve-d1-board.mjs`).  
> **Figma MCP Audit:** Verified via `figma_figma/whoami` (`View` seat on starter team, no prior frames); canonical visual reference and tokens live in Git (`wiki/Design-Direction.md` → `@final-third/design-tokens` in `D3`).

---

## 1. Visual Soul & Aesthetic North Star (BuildGood *Best Design*)

**Obsidian Moonstone & Dawn Copper** draws from contemporary sacred Islamic architecture (*Louvre Abu Dhabi's Rain of Light*, *Aga Khan Museum*): pure OLED stillness that melts into the phone bezel at 3 AM, surgical `1px` architectural hairlines with restrained reticle corners, luminous moonstone silver typography, and a muted rose-copper pre-dawn horizon.

### Non-Negotiable Principles
- **Signature Hero — Live 3D Celestial World Globe:** Custom 60fps draggable orthographic Canvas globe with real simplified landmass polygons (zero external map tiles, offline-capable), obsidian ocean sphere, gossamer moonlit-silver coastlines & meridian graticule, curved silver-to-rose-copper Last-Third twilight ribbon, pulsing moonstone beacons, and razor-fine dawn-copper great-circle Dua/Ameen comet arcs.
- **Zero Generic Dark SaaS Slop:** No neon cyberpunk glow, no generic purple gradients, no cluttered bento dashboards, no clipart crescent moons. Elevation is expressed purely through disciplined tonal steps and `1px` hairline borders.
- **True OLED 3 AM Comfort + WCAG 2.1 AA:** True `#050507` obsidian canvas with mathematically audited contrast (all body and accent pairs exceed WCAG **AAA**, all interactive borders exceed **3.0:1**).
- **Thumb-First Mobile Craft:** Designed first for `320px` and `390px` viewports with bottom-anchored primary CTAs (`>= 44px` tap targets) and effortless one-handed reach.
- **Motion with Respect:** Architectural precision easing (`cubic-bezier(0.16, 1, 0.3, 1)`, `320ms`) with full `prefers-reduced-motion: reduce` stillness fallback (`0ms` transitions, static globe frame).

---

## 2. Locked Colour Token Palette & WCAG 2.1 AA Audit

### Surface & Border Tokens
| Token | Hex | Role |
|---|---|---|
| `--bg-canvas` | `#050507` | Pure Obsidian — OLED app canvas & Quiet Qiyam void |
| `--bg-elevated` | `#0B0C10` | Basalt Slate — control trays, inputs, bottom bars |
| `--bg-card` | `#111319` | Smoked Glass Obsidian — horizon sheets, Dua cards, composer cards |
| `--bg-subtle` | `#191C24` | Honed Graphite — pills, secondary buttons, active toggles |
| `--border-subtle` | `#252936` | Hairline divider & structural frame border |
| `--border-interactive` | `#6F788C` | Hairline Silver — interactive input/button borders & focus frame |
| `--ops-surface` | `#22162B` | Obsidian Violet — visually unmistakable header tint for isolated `apps/ops-pwa` |

### Text & Semantic Accent Tokens
| Token | Hex | Role |
|---|---|---|
| `--fg-primary` | `#F2F4F8` | Moonstone Alabaster — primary headlines, dua text, Arabic verses |
| `--fg-secondary` | `#B8C0CF` | Moonlit Silver — supporting copy, translations, tallies |
| `--fg-muted` | `#8F99AD` | Lunar Mist — eyebrows, timestamps, metadata, captions |
| `--accent` | `#DDA082` | Dawn Copper — primary CTAs, twilight band, active states, Arabic brand mark |
| `--accent-soft` | `#B37A60` | Burnished Copper — subtle hover/pressed copper step |
| `--on-accent` | `#09080A` | Obsidian Ink — high-contrast text on Dawn Copper buttons/chips |
| `--qiyam` | `#74CFAF` | Celadon Mist — Ameen confirmation, AI Adab pass, Qiyam accents |
| `--guidance` | `#E8B87D` | Pale Amber — compassionate AI Adab soft-reject rewrite guidance |
| `--crisis` | `#E892A2` | Quiet Rose — private Crisis Care Sanctuary & helpline highlights |

### Verified WCAG 2.1 Contrast Matrix
| Foreground / Background Pair | Hex Pair | Ratio | WCAG Level |
|---|---|---|---|
| Primary Text / Canvas | `#F2F4F8` on `#050507` | **18.49:1** | AAA Pass |
| Primary Text / Card | `#F2F4F8` on `#111319` | **16.86:1** | AAA Pass |
| Secondary Text / Card | `#B8C0CF` on `#111319` | **10.15:1** | AAA Pass |
| Muted Meta / Card | `#8F99AD` on `#111319` | **6.48:1** | AA Pass |
| Muted Meta / Pill | `#8F99AD` on `#191C24` | **5.94:1** | AA Pass |
| Dawn Copper Accent / Card | `#DDA082` on `#111319` | **8.33:1** | AAA Pass |
| Button Ink / Dawn Copper | `#09080A` on `#DDA082` | **8.97:1** | AAA Pass |
| Celadon Qiyam / Card | `#74CFAF` on `#111319` | **9.98:1** | AAA Pass |
| Amber Guidance / Card | `#E8B87D` on `#111319` | **10.24:1** | AAA Pass |
| Quiet Rose Crisis / Card | `#E892A2` on `#111319` | **8.01:1** | AAA Pass |
| Interactive Border / Card | `#6F788C` on `#111319` | **4.19:1** | AA UI Pass (>=3:1) |

---

## 3. Locked Self-Hostable Typography Scale

All four fonts are **100% self-hostable as local WOFF2 assets via Fontsource** (zero runtime CDN requirement for offline PWA mode):

| Role | Family | Fontsource Package | Weights | Usage & Rhythm |
|---|---|---|---|---|
| **Display Editorial** | `Instrument Serif` | `@fontsource/instrument-serif` | `400` | Hero headlines (`1.62rem`, `line-height: 1.18`), Dua card text (`1.32rem`, `line-height: 1.48`), brand lockup |
| **Arabic Naskh** | `Noto Naskh Arabic` | `@fontsource-variable/noto-naskh-arabic` | `400`, `600` | Quran verses (`1.38rem`, `line-height: 1.98` for full tashkeel headroom), `ثلث`, `يَا رَبّ`, `وَلَكَ بِمِثْلٍ` |
| **UI Sans** | `Inter` | `@fontsource-variable/inter` | `400`, `500`, `600` | Body copy (`0.84rem–0.94rem`), buttons, composer input, helplines |
| **Tabular Solar Mono** | `IBM Plex Mono` | `@fontsource/ibm-plex-mono` | `400`, `500` | `font-variant-numeric: tabular-nums` — Fajr countdowns, local window (`02:34 – 04:51`), eyebrow tags (`0.66rem`, `letter-spacing: 0.14em`), receipts |

---

## 4. Shape, Radius, Elevation & Motion Scale

- **Geometry:** Crisp architectural minimalism — subtle corners with razor `1px` hairlines and faint `9px` Dawn Copper (`rgba(221, 160, 130, 0.55)`) corner reticle ticks on focal cards (Horizon Sheet, Dua Card, Composer Card, Quran Verse Card).
- **Radius Scale:**
  - `--radius-card`: `6px`
  - `--radius-button`: `4px`
  - `--radius-input`: `4px`
  - `--radius-chip`: `3px`
- **Elevation:** Zero heavy drop shadows; surface separation via tonal steps (`#050507` → `#0B0C10` → `#111319` → `#191C24`) and `1px solid #272C3A` inset hairlines.
- **Motion Curve (*Architectural Precision*):**
  - `--motion-ease`: `cubic-bezier(0.16, 1, 0.3, 1)`
  - `--motion-duration-fast`: `180ms`
  - `--motion-duration-base`: `320ms`
  - Reduced motion (`prefers-reduced-motion: reduce`): `0ms` transitions, static globe meridian render.

---

## 5. Locked 3D Celestial World Globe Styling

| Parameter | Value | Visual Purpose |
|---|---|---|
| Ocean Sphere Gradient | `#141720` → `#0A0C11` → `#030406` | Deep obsidian sphere with subtle specular depth |
| Atmospheric Halo | `rgba(201, 215, 236, 0.16)` | Soft moonstone lunar rim |
| Outer Celestial Ring | `reticle` style — `1px` hairline ring (`r + 11px`) + 4 cardinal crosshair ticks (`rgba(201, 215, 236, 0.34)`) | Observatory precision without ornamental clutter |
| Graticule Grid | `rgba(201, 215, 236, 0.11)` | Subtle 30° latitude/longitude lines |
| Landmass Fill (Day / 3 AM) | `#1A1E29` / `#252B3B` | Low-contrast graphite continents |
| Coastline Stroke | `rgba(201, 215, 236, 0.35)` | Crisp moonlit-silver landmass silhouettes |
| Night shadow & pre-dawn glow | Night `rgb(2, 4, 12)` at 45%, daylight `rgb(201, 215, 236)` at 10%, glow `rgb(221, 160, 130)` up to 31.5% | Real day/night shading; the glow marks the last third of the night, brightens toward Fajr, and has no outlines (`packages/globe/src/night-shade.ts`) |
| Active City Beacons | Core `#F3D3C3`, halo `rgba(221, 160, 130, 0.42)` | Gentle pulsing pinpoint lights in active cities |
| Great-Circle Comet Arcs | Stroke `#E9B399`, glow `rgba(221, 160, 130, 0.48)` | Elevated 3D Dua & Ameen arcs across continents |

---

## 6. Downstream Design Execution (`D2` → `D3`)
- **`D2` ([#8](https://github.com/jdtoon/drive-the-community/issues/8)) — LOCKED:** Applied **Obsidian Moonstone & Dawn Copper** across all 9 screens (`01`–`07` Public PWA + `08`–`09` Private Ops PWA) in [Product.md](./Product.md) and the interactive UX Flow Board (`docs/design/d2-ux-flows-board/`, served via `node scripts/serve-d2-board.mjs 4174`):
  - **Responsive & Thumb-Zone Contract:** Verified at `320×568`, `390×844`, and `1280×800` with strict `scrollWidth <= clientWidth` zero horizontal overflow and `>= 44px` tap targets (`min-height: 44px`) on all primary CTAs, chips, and actions.
  - **Complete Edge-State & Ops Contract:** Covers Happy, Loading, Empty, Error, Offline, Dawn/Window-Boundary, and `prefers-reduced-motion: reduce`, plus all AI Adab states (including Crisis Care Sanctuary helplines), Ameen ripples, Receipt lifecycle, Quiet Qiyam offline mode, Zero-PII 9:16 Share Card, and `apps/ops-pwa` (`--ops-surface: #22162B` header tint, `Cache-Control: no-store` badge, Cloudflare Access `401`/`403` gate, offline block, and Read-Only Judge Audit Showcase mode).
  - **Keyboard & ARIA Contract:** `2px solid var(--border-interactive)` visible focus rings, `Escape` + focus trap on all confirmation/flag modals, and `aria-live="polite"` announcements on dynamic verdicts, Ameen ripples, and Ops actions.
- **`D3` ([#9](https://github.com/jdtoon/drive-the-community/issues/9)):** Codify every token above into `@final-third/design-tokens` (with self-hosted Fontsource WOFF2 imports), build accessible Svelte 5 primitives in `@final-third/ui`, and enforce the static raw-hex CI gate.
