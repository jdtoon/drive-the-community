# F6 Release `v1.0.0` & Production Judge Dry-Run Proof

- **Issue:** `#6` (`F6`)
- **Release Tag / Version:** `v1.0.0` (https://github.com/jdtoon/drive-the-community/releases/tag/v1.0.0)
- **Frozen `main` Commit SHA:** `6d4902e8ff03e9d31a81fa9f9e74a2c9eed812c0` (PR `#66` release bump + PR `#67` Preview Mode fix)
- **Cloudflare Account:** `Drivethecommunity@junaidd.com's Account` (`5732073e8e2929e69b8ee7b47b5734fb`)
- **Promote Production Workflow Run:** https://github.com/jdtoon/drive-the-community/actions/runs/48534558879 (Succeeded in `2m43s`)
- **Deploy Staging Reference:** https://github.com/jdtoon/drive-the-community/actions/runs/48533900363 (Succeeded in `3m31s`)

## Clean Incognito Production Judge Dry-Run (`390×844` & `1280×800`)

All checks executed against live Production (`6d4902e`) with **0 unexpected console or network errors** and **0px horizontal overflow**:

| Surface | Viewport | Expected | Verified Screenshot |
|---|---|---|---|
| `https://final-third-launch.drivethecommunity.workers.dev/` | `1280×800`, `390×844` | HTTP `200`, live 3D globe canvas, 0 errors | [01-launch-desktop-1280.png](./01-launch-desktop-1280.png), [02-launch-mobile-390.png](./02-launch-mobile-390.png) |
| `https://final-third-public-pwa.drivethecommunity.workers.dev/` | `390×844`, `1280×800` | HTTP `200`, `/api/globe/snapshot` `200`, live 3D globe, 0 errors | [03-public-home-mobile-390.png](./03-public-home-mobile-390.png), [04-public-home-desktop-1280.png](./04-public-home-desktop-1280.png) |
| `https://final-third-public-pwa.drivethecommunity.workers.dev/?preview=3am` | `390×844`, `1280×800` | Direct auto-activation of Preview 3 AM Watch, 0 console errors | [05-preview-3am-home-390.png](./05-preview-3am-home-390.png), [06-preview-3am-desktop-1280.png](./06-preview-3am-desktop-1280.png) |
| `/watch` (Preview Mode) | `390×844` | Sample card deck, `Say Ameen` emerald ripple & `وَلَكَ بِمِثْلٍ`, 0 errors | [07-preview-watch-ameen-390.png](./07-preview-watch-ameen-390.png) |
| `/compose` (AI Adab PII + URL Soft-Reject) | `390×844` | HTTP `422`, `Nothing was saved`, draft preserved, zero plaintext stored | [08-compose-pii-soft-reject-390.png](./08-compose-pii-soft-reject-390.png) |
| `/compose` (Crisis Care Sanctuary) | `390×844` | Immediate compassionate helplines (`not alone`), zero plaintext stored | [09-compose-crisis-sanctuary-390.png](./09-compose-crisis-sanctuary-390.png) |
| `/share` (Zero-PII 9:16 Night Card) | `390×844` | Client-side Canvas render, zero dua text / PII, 0 errors | [10-share-card-390.png](./10-share-card-390.png) |
| `/qiyam` (Quiet Qiyam Companion) | `390×844` | Live R2-cached Quran Foundation API (`Al-Muzzammil 73:1–8` + Mishary Alafasy audio) + LaunchGood card, 0 errors | [11-qiyam-quran-audio-390.png](./11-qiyam-quran-audio-390.png) |
| `https://final-third-ops-pwa.drivethecommunity.workers.dev/showcase` | `390×844` | Cloudflare Access `302` → `drivethecommunity.cloudflareaccess.com`, `Cache-Control: no-store`; `ops-gw /ops/api/queue` `401` + `no-store` | [12-ops-access-gate-390.png](./12-ops-access-gate-390.png) |

## Demo Video Status
- **Draft v1 (`final-third-buildgood-demo-v1.0.0.mp4`):** `1920×1080`, `30fps`, `221.39s` (`3m 41s` <= `4:00`), `24.13 MB`, synthesized with Cloudflare Workers AI `@cf/deepgram/aura-2-en`.
- **Follow-Up Polish Tickets Requested Before Final Submission Freeze:**
  - `#68` (`D4`): Declutter copy & visual design across Public PWA & Launch Site.
  - `#69` (`V5`): Upgrade demo video voiceover with natural voice + accurate Islamic/Arabic pronunciation.
  - `#70` (`P6`): Investigate & refine odd north–south highlighted twilight band on 3D Celestial World Globe.
