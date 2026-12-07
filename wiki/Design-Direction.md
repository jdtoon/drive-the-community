# Design Direction & Polish Roadmap

> **Important Note from Product Owner (7 Dec 2026):** The concept, 3D globe centerpiece, flows, and integrations are **locked**, while the **colours, shapes, typography, and tactile feel still require dedicated visual craft exploration** in issues `D1` and `D2` before tokens are frozen in `D3`.

## 1. Non-Negotiable Aesthetic Goals (Targeting BuildGood *Best Design*)
- **Signature Hero — Live 3D Celestial World Globe:** Custom 60fps draggable orthographic Canvas globe with real simplified landmass polygons (~15 KB vector, zero heavy map tile bloat, offline-capable), curved real-time Last-Third twilight ribbon, pulsing coarse-city beacons, and elevated 3D great-circle Dua/Ameen comet arcs.
- **No Generic AI-Slop Dark SaaS Cards:** Avoid neon cyberpunk glows, generic purple gradients, cluttered dashboard grids, and clipart crescent moons. Aim for tactile astronomical precision, calm breathing whitespace, and quiet reverence.
- **OLED Night Comfort + WCAG AA Contrast:** Must feel gentle on tired eyes at 3 AM while maintaining ≥4.5:1 contrast for body copy and ≥3:1 for controls and focus indicators.
- **Thumb-First Mobile Craft:** Designed first for `320px` and `390px` viewports with bottom-anchored primary CTAs and effortless 1-hand reach.
- **Motion with Respect:** Smooth 60fps globe spin and subtle breathing pulses, with full `prefers-reduced-motion` stillness fallback.

## 2. Current Baseline Palette & Typography (To Be Refined in `D1`)
- **Surfaces:** OLED Void (`#050814`), Deep Lapis (`#0F1836`), Night Horizon (`#18254F`), Ops Plum (`#2C1C3B` for isolated moderator workspace).
- **Accents:** Astrolabe Gold (`#E7B863`), Parchment Ivory (`#F7F3EA`), Qiyam Emerald (`#5CD4A1`), Amber Guidance (`#F2B75E`), Sanctuary Rose (`#EB8498`).
- **Fonts (to evaluate & self-host in production):** Display serif (`Cormorant Garamond` / alternatives), Arabic Naskh (`Amiri` / alternatives), UI sans (`Plus Jakarta Sans` / alternatives), tabular solar mono (`JetBrains Mono`).

## 3. Open Design Craft Work (`D1` → `D3`)
- **`D1` (Visual Identity Exploration):** Present 2–3 distinct colour/shape/font/texture refinements via an interactive HTML comparison board (e.g., *Brass Astrolabe* vs *Kairouan Indigo Parchment* vs *Obsidian Moonstone*) and let Junaid pick the winning visual identity.
- **`D2` (Complete Flows & Edge-State Spec):** Lock exact micro-copy, empty/loading/error/offline/dawn-transition states across all 9 screens at `320px`, `390px`, and desktop widths.
- **`D3` (Design Tokens & Svelte 5 UI Library):** Codify the winning palette, self-hosted fonts, spacing, radii, and accessible Svelte 5 primitives into `@final-third/design-tokens` and `@final-third/ui`.
