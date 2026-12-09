# Evidence Proof — `V2` (#30)

- **Issue:** [#30](https://github.com/jdtoon/drive-the-community/issues/30) — Playwright MCP adversarial safety & Private Ops audit proof (PII, spam, crisis, Access gate & zero cache leak)
- **Environment:** Live Cloudflare Staging (`Account 5732073e8e2929e69b8ee7b47b5734fb`)
  - Public PWA: `https://final-third-public-pwa-staging.drivethecommunity.workers.dev`
  - Public Gateway: `https://final-third-public-gw-staging.drivethecommunity.workers.dev`
  - Private Ops PWA: `https://final-third-ops-pwa-staging.drivethecommunity.workers.dev`
  - Private Ops Gateway: `https://final-third-ops-gw-staging.drivethecommunity.workers.dev`
- **Tested Staging Commit SHA:** `3ce03f9` (`Deploy Staging` run `48347174819`)
- **Branch:** `verify/v2-safety-ops-staging`
- **Release / Version:** `v0.1.0`

## Adversarial Walkthrough Summary
- **Unexpected console / page errors:** `0` uncaught page errors; only the two expected HTTP `422` responses from `/api/duas` for soft-rejected PII and spam submissions.
- **Horizontal overflow (`scrollWidth > clientWidth`):** `0px` across `320×568`, `390×844`, and `1280×800`.
- **Public PWA (`/compose`) Adversarial Safety Paths:**
  1. **PII + URL Soft-Rejection (`390×844`):** Submitted phone number + URL (`+1-555-019-9988`, `https://example.com/help`). Layer 1 (`adab-rules-v1.0.0`) returned `422` (`CONTAINS_PII`), displayed warm rewrite guidance (*"A gentle note: To protect your privacy, please remove phone numbers, email addresses, or financial details before sharing. Nothing was saved. Your draft is still here — edit it and try again."*), preserved the draft (`85 / 180`), and persisted **zero plaintext**.
  2. **Commercial Crypto Spam Block (`390×844`):** Submitted all-caps promotional crypto spam. Layer 1 (`adab-rules-v1.0.0`) returned `422` (`COMMERCIAL_OR_SPAM`), displayed calm rewrite guidance, preserved the draft (`109 / 180`), and persisted **zero plaintext**.
  3. **Compassionate Crisis Care Sanctuary (`320×568`, `390×844`, `1280×800`):** Submitted self-harm crisis phrase. Layer 1 (`adab-rules-v1.0.0`) immediately intercepted (`CRISIS_KEYWORD_MATCH`) and rendered the Private Care Sanctuary (*"You are not alone tonight."*) with actionable helplines (`SADAG · 0800 567 567`, `988 Suicide & Crisis Lifeline`, `findahelpline.com`), link to `/qiyam`, and *"Return to a blank page"*. Zero plaintext persisted.
- **Immutable Audit Trail & Zero Plaintext Retention (`ft-directory-audit-staging` & `ft-dua-emea-staging`):**
  - Verified 3 new append-only `audit_events` rows in `ft-directory-audit-staging`:
    - `f18aff43-109d-4247-a3f7-318cbe599aa6` · `soft_rejected` · `CONTAINS_PII` · `text_sha256: 0502c5846ba63ae2...` · `target_dua_id: null`
    - `289f3cf5-f1b4-4110-a18f-c6a0cd50d310` · `soft_rejected` · `COMMERCIAL_OR_SPAM` · `text_sha256: 30095408ffb45077...` · `target_dua_id: null`
    - `83a00b7d-e18e-49bd-9349-84daf3503a29` · `crisis_intercept` · `CRISIS_KEYWORD_MATCH` · `text_sha256: dd09772c69c246e5...` · `target_dua_id: null`
  - Verified `SELECT COUNT(*) AS leaked_duas FROM duas WHERE body LIKE '%555-019%' OR body LIKE '%example.com%' OR body LIKE '%CRYPTO%' OR body LIKE '%end my life%'` returned `0` on `ft-dua-emea-staging`.
- **Private Ops PWA & `ops-gateway` Security Proof:**
  - Unauthenticated `GET /ops/api/queue`, `GET /ops/api/audit`, and `GET /ops/api/session` on `final-third-ops-gw-staging` all returned `401 Unauthorized` (`{"code":"UNAUTHORIZED","error":"Missing Cloudflare Access assertion."}`) with:
    - `Cache-Control: no-store, no-cache, must-revalidate, private`
    - `Vary: Cf-Access-Jwt-Assertion`
    - `Pragma: no-cache`
    - `X-Content-Type-Options: nosniff`
  - Unauthenticated navigation to `final-third-ops-pwa-staging.drivethecommunity.workers.dev/` returned `302 Found` with `Cache-Control: private, max-age=0, no-store, no-cache, must-revalidate` redirecting to `drivethecommunity.cloudflareaccess.com` (`Sign in ・ Cloudflare Access`).
  - Browser `caches.keys()` inspection confirmed `[]` (`0` cached `/ops/api/*` responses).

## Captured Redacted Screenshots
- [compose-soft-reject-pii-390.png](./compose-soft-reject-pii-390.png) — Soft-rejected PII + URL rewrite hint with draft preserved at `390×844`
- [compose-spam-blocked-390.png](./compose-spam-blocked-390.png) — Blocked commercial crypto spam with calm rewrite hint at `390×844`
- [compose-crisis-sanctuary-390.png](./compose-crisis-sanctuary-390.png) — Compassionate Crisis Care Sanctuary at `390×844`
- [compose-crisis-sanctuary-320.png](./compose-crisis-sanctuary-320.png) — Compassionate Crisis Care Sanctuary at `320×568` (`0px` overflow)
- [compose-crisis-sanctuary-1280.png](./compose-crisis-sanctuary-1280.png) — Compassionate Crisis Care Sanctuary at `1280×800` (`0px` overflow)
- [ops-access-gate-1280.png](./ops-access-gate-1280.png) — Live Cloudflare Access login gate on `final-third-ops-pwa-staging` at `1280×800`
