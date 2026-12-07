# Explicit External Integrations Matrix

Every external integration in **The Final Third** is **strictly optional**, **read-only**, **zero-login**, cached on Cloudflare R2, and paired with a bundled offline fallback so nothing can ever break the core Night Watch experience or judge demo.

| Integration / Perk | Classification | Exact Purpose | User Login? | Failure / Offline Fallback |
|---|---|---|---|---|
| **Cloudflare Workers AI** | Core Runtime | Layer 2 server-side Adab & safety classification inside `guardian-service` before any dua enters live rotation. | None | Deterministic `@final-third/adab-rules` runs first; on AI timeout, borderline items route safely to `flagged_review` in Ops rather than blindly publishing. |
| **Quran Foundation API** | **Optional** (Read-Only Perk) | Fetches curated night-prayer Ayahs (Arabic Uthmani script, English translation, reciter audio URLs) for **Quiet Qiyam Mode**, cached in R2 (`ft-content-cache-*`). | **None** *(NO Quran ID)* | Bundled static verified JSON of 10 classic night-prayer passages + Prophetic night duas. |
| **LaunchGood API** | **Optional** (Read-Only Perk) | Fetches 1–2 live Ramadan campaigns for a single subtle post-Qiyam closing card (*"Seal the night with hidden charity"*) linking straight to LaunchGood. | **None** | Gracefully omits card or links to LaunchGood Ramadan hub. Zero payment processing inside our app. |
| **GiveFeedback Agency** | **Optional** (Build-Week QA Perk) | Used during `V4` for real-user narrated usability sessions. Never embedded in production runtime code. | None | Playwright MCP walkthrough proofs. |
| **Quran ID** | **Excluded** | Deliberately excluded so `apps/public-pwa` remains **100% accountless**. | N/A | N/A |
| **PayGood API** | **Excluded** | Deliberately excluded; we do not process donations or handle money. | N/A | N/A |
| **Qaf API & Tarteel QUL** | **Excluded** | Deliberately excluded to keep the product cohesive and focused within 6 days. | N/A | N/A |
