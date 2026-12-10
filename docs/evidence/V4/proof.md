# V4 Production Promotion & Verification Proof (`v1.0.0-rc.1`)

- **Issue:** `#32` (`V4`)
- **Release Tag / Version:** `v1.0.0-rc.1`
- **Promoted `main` Commit SHA:** `112568d0f86edcf54bc9e3a9a9580c9078adfd52` (PR `#64`)
- **Cloudflare Account:** `Drivethecommunity@junaidd.com's Account` (`5732073e8e2929e69b8ee7b47b5734fb`)
- **Promote Production Workflow Run:** `https://github.com/jdtoon/drive-the-community/actions/runs/48494610265` (Succeeded in `3m44s`)
- **Related V4 Artifacts:** [usability.md](./usability.md) · [social-reach.md](./social-reach.md)

## Live Production Endpoint Verification

| Endpoint | Expected | Observed |
|---|---|---|
| `https://final-third-launch.drivethecommunity.workers.dev/` | HTTP `200` | `HTTP 200` (live 3D globe hero + OG metadata) |
| `https://final-third-launch.drivethecommunity.workers.dev/og-preview.png` | HTTP `200` | `HTTP 200` |
| `https://final-third-public-pwa.drivethecommunity.workers.dev/` | HTTP `200` | `HTTP 200` |
| `https://final-third-ops-pwa.drivethecommunity.workers.dev/` | Cloudflare Access `302` + `no-store` | `HTTP 302 Found` → `drivethecommunity.cloudflareaccess.com/cdn-cgi/access/login/...` (`Cache-Control: private, max-age=0, no-store, no-cache, must-revalidate`) |
| `https://final-third-public-gw.drivethecommunity.workers.dev/health` | HTTP `200`, `env: "production"` | `{"status":"ok","service":"public-gateway","env":"production"}` |
| `https://final-third-ops-gw.drivethecommunity.workers.dev/health` | HTTP `200`, `env: "production"` | `{"status":"ok","service":"ops-gateway","env":"production"}` |
| `https://final-third-ops-gw.drivethecommunity.workers.dev/ops/api/queue` | HTTP `401` + `Cache-Control: no-store` | `HTTP 401 Unauthorized` (`Cache-Control: no-store, no-cache, must-revalidate, private`, `code: "UNAUTHORIZED"`) |

## Live Integrations & AI Adab Moderation in Production

1. **Quran Foundation API (`GET /api/qiyam/content?includeCharity=true`):**
   - Observed: `passages.source=live`, `count=18` (10 live Quran Foundation passages via `translations=20` Saheeh International + 8 curated Prophetic night duas), `firstAudio=https://verses.quran.com/Alafasy/mp3/073001.mp3`, `charity=fallback` (zero-failure LaunchGood discover card).
2. **AI Adab Guardian (`POST /api/duas` PII soft-reject probe — zero plaintext persisted):**
   - Observed: `{"status":"soft_rejected","reasonCode":"CONTAINS_PII","guidance":"To protect your privacy, please remove phone numbers, email addresses, or financial details before sharing. Nothing was saved."}`
