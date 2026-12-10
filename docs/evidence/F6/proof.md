# F6 Release Freeze (`v1.0.0` → `v1.0.1`) & Production Judge Dry-Run Proof

- **Issue:** `#6` (`F6`)
- **Initial Production Release Tag:** `v1.0.0` (`6d4902e8ff03e9d31a81fa9f9e74a2c9eed812c0`, `Promote Production` run `48534558879`)
- **Post-Polish Live Production Build Verified:** `206542af66cf0c7a771e4def8fb443a1d7fbf642` (`Promote Production` run `48566435162` — includes `P6` night-shadow globe & **Thuluth** rename + `D4` UI/copy declutter)
- **Final Frozen Release Version:** `v1.0.1` (promoted via `Promote Production` on Cloudflare Account `5732073e8e2929e69b8ee7b47b5734fb`)

## Clean Incognito Production Judge Dry-Run (`390×844` & `1280×800`)

Verified live Production across mobile (`390×844`) and desktop (`1280×800`) with **0 unexpected console or network errors** and **0px horizontal overflow**:

| Surface | Viewport | Expected | Verified Artifact |
|---|---|---|---|
| `https://final-third-launch.drivethecommunity.workers.dev/` | `1280×800`, `390×844` | HTTP `200`, live 3D globe canvas, 0 errors | [01-launch-desktop-1280.png](./01-launch-desktop-1280.png), [02-launch-mobile-390.png](./02-launch-mobile-390.png), [V5 frame-1](../V5/frame-1-8s.png) |
| `https://final-third-public-pwa.drivethecommunity.workers.dev/` | `390×844`, `1280×800` | HTTP `200`, `/api/globe/snapshot` `200`, live 3D globe, 0 errors | [03-public-home-mobile-390.png](./03-public-home-mobile-390.png), [04-public-home-desktop-1280.png](./04-public-home-desktop-1280.png), [V5 frame-2](../V5/frame-2-42s.png) |
| `https://final-third-public-pwa.drivethecommunity.workers.dev/?preview=3am` | `390×844`, `1280×800` | Direct auto-activation of Preview Watch, 0 console errors | [05-preview-3am-home-390.png](./05-preview-3am-home-390.png), [06-preview-3am-desktop-1280.png](./06-preview-3am-desktop-1280.png), [V5 frame-6](../V5/frame-6-200s.png) |
| `/watch` (Preview Mode) | `390×844` | Sample card deck, `Ameen` emerald ripple & `وَلَكَ بِمِثْلٍ`, 0 errors | [07-preview-watch-ameen-390.png](./07-preview-watch-ameen-390.png), [V5 frame-4](../V5/frame-4-128s.png) |
| `/compose` (AI Adab PII + URL Soft-Reject) | `390×844` | HTTP `422`, draft preserved, zero plaintext stored | [08-compose-pii-soft-reject-390.png](./08-compose-pii-soft-reject-390.png) |
| `/compose` (Crisis Care Sanctuary) | `390×844` | Immediate compassionate helplines (`You are not alone.`), zero plaintext stored | [09-compose-crisis-sanctuary-390.png](./09-compose-crisis-sanctuary-390.png) |
| `/share` (Zero-PII 9:16 Night Card) | `390×844` | Client-side Canvas render, zero dua text / PII, 0 errors | [10-share-card-390.png](./10-share-card-390.png) |
| `/qiyam` (Quiet Qiyam Companion) | `390×844` | Live R2-cached Quran Foundation API (`Al-Muzzammil 73:1–8` + Mishary Alafasy audio) + LaunchGood link, 0 errors | [11-qiyam-quran-audio-390.png](./11-qiyam-quran-audio-390.png), [V5 frame-5](../V5/frame-5-168s.png) |
| `https://final-third-ops-pwa.drivethecommunity.workers.dev/showcase` | `390×844` | Cloudflare Access `302` → `drivethecommunity.cloudflareaccess.com`, `Cache-Control: no-store`; `ops-gw /ops/api/queue` `401` + `no-store` | [12-ops-access-gate-390.png](./12-ops-access-gate-390.png) |

## Approved BuildGood Demo Video (`V5`, `#69`)
- **Approved File:** `thuluth-demo-opt2-christopher-hamdan.mp4` (**Option 2** — `en-US-ChristopherNeural` + `ar-AE-HamdanNeural` native Arabic pronunciation)
- **Specs:** `3m 29s` (`209.13s` <= `4:00`), `1920×1080`, `30 fps`, H.264 High, AAC `192 kbps` / `48 kHz`, `-16 LUFS`, `17.38 MB`.
- **Full Proof:** [docs/evidence/V5/proof.md](../V5/proof.md)
