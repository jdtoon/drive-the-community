# Product Specification — The Final Third (*Thuluth · ثلث*)

## 1. Core Thesis
In the final third of every night (*Thuluth al-Layl*, the last third between Maghrib and Fajr), Muslims wake quietly for Tahajjud and heartfelt dua. Yet waking up at 3 AM feels solitary — and millions carry heavy burdens alone during the day.

**The Final Third** connects the two halves of the Earth in real time:
- **Daytime senders (and 2 PM hackathon judges):** See where it is currently the Last Third of the Night on a live rotating **3D celestial world globe**, send an anonymous dua straight into that active night band, schedule tonight's local window (`.ics`), or enter a clearly badged **Preview 3 AM Watch**.
- **3 AM Night Watchers:** Light up their coarse city anonymously on the globe, pray through a calm **one-card-at-a-time Ameen deck** (zero feeds, zero comments, zero usernames), send live **Ameen light arcs** back across continents (*"And for you the same"*), and enter **Quiet Qiyam Mode**.

## 2. Non-Negotiable Product Invariants
1. **100% Accountless & Private Public PWA:** Zero sign-up, zero emails, zero usernames, zero exact GPS, zero Quran ID login. Senders own their duas solely via opaque device-held receipt tokens (`SHA-256` hashed server-side) and can hard-delete anytime.
2. **Anti-Doomscroll Craft:** One dua card at a time; no vanity follower counts, no comment threads, no infinite scrolling feed.
3. **AI Adab & Safety First:** Every dua passes deterministic pure-TS rules + Cloudflare Workers AI before touching live rotation. Spam/PII is gently soft-rejected; acute distress/self-harm is privately intercepted with immediate Care Sanctuary helplines and **never published**.
4. **48-Hour Ephemeral Sky:** Active duas auto-expire after 48 hours so every night feels alive and fresh.
5. **Year-Round & Ramadan:** The Last Third happens 365 nights a year, peaking naturally during Ramadan and the Last 10 Nights (*Laylatul Qadr*).

## 3. Complete 9-Screen Surface Map

### Public PWA (`apps/public-pwa`)
1. **01 · Live 3D Globe (Daytime Mode):** Draggable 3D sphere, curved golden Final Third band, pulsing city beacons, great-circle Dua/Ameen comet arcs, tonight's local window + `.ics`, CTA to send dua or Preview 3 AM Watch.
2. **02 · Live 3D Globe (3 AM Local Night Mode):** Centers on user's meridian inside the golden band, subtle Fajr remaining pill, quiet presence confirmation, CTAs to Night Watch & Quiet Qiyam.
3. **03 · Private Dua Composer + AI Adab Guardian (4 States):** Category chips (*Healing, Family, Guidance, Grief, Gratitude, Ummah, Quiet Struggle*), ≤180 chars, coarse city selector, and 4 complete states: *Compose*, *Approved + Private Receipt*, *Soft-Rejected Rewrite Guidance*, and *Compassionate Crisis Care Sanctuary*.
4. **04 · Night Watch Ameen Deck:** Single calm card, tactile *Say Ameen* button, idempotent per device, globe arc + *"And for you the same"* whisper, discreet `⚑ Flag` button.
5. **05 · My Private Duas & Receipts:** Live Ameen count & broad cities reached, copy/import private receipt link, open Zero-PII Share Card, and immediate *Delete Now*.
6. **06 · Quiet Qiyam Companion:** OLED night mode, brass Fajr progress arc, optional read-only **Quran Foundation API** night verses + reciter audio, authentic Prophetic night duas, and 1 subtle optional **LaunchGood API** closing card (*"Seal the night with hidden charity"*).
7. **07 · Zero-PII 9:16 Shareable Night Card:** Client-rendered dark-sky astrolabe PNG milestone card (zero dua text or identity) with Web Share API & download.

### Private Moderator Ops PWA (`apps/ops-pwa`)
8. **08 · Adab Review Inbox:** Borderline AI flags & user reports with Approve / Remove / Confirm Crisis Hold actions and mandatory reason notes.
9. **09 · Guardrail Telemetry, Controls & Immutable Audit Trail:** 24h AI Guardian counts, emergency region slow-mode/pause toggles, and append-only audit log (`Cache-Control: no-store`).
