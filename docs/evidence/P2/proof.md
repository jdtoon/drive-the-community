# Verification Proof — `P2` (Issue #25)

- **Issue:** [#25](https://github.com/jdtoon/drive-the-community/issues/25) — Public PWA Home (Screens 01 & 02)
- **Branch / Base Commit:** `feat/p2-public-home` (`395894c`)
- **Date Verified:** 2026-12-08
- **Environment:** Local `workerd` + Playwright Chromium; Vitest v3.1.4

> **Redaction Note:** Accountless; screenshots contain only coarse city names and synthetic preview activity. No tokens, dua text, or PII.

## Results
- `pnpm check:all && pnpm build` — green across all workspace projects.
- `apps/public-pwa` Vitest: **51/51** (5 files), including horizon/WS tests and challenger probes (regional snapshot merge, reconnect backoff, RFC 5545 `.ics`).
- Playwright walkthrough at 320px / 390px / 1280px (Daytime and Preview 3 AM):

| Viewport | Screenshot |
|---|---|
| 320px Daytime | [01](./01-p2-320px-daytime.png) |
| 390px Daytime | [02](./02-p2-390px-daytime.png) |
| 390px Preview 3 AM | [03](./03-p2-390px-preview-3am.png) |
| 1280px Daytime | [04](./04-p2-1280px-daytime.png) |
| 1280px Preview 3 AM | [05](./05-p2-1280px-preview-3am.png) |
