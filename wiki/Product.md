# Product Specification — Thuluth (*ثلث*)

> **UX Spec Status:** **LOCKED** in Issue [`D2`](https://github.com/jdtoon/drive-the-community/issues/8)  
> **Visual Identity:** Direction B — *Obsidian Moonstone & Dawn Copper* ([Design-Direction.md](./Design-Direction.md))  
> **Interactive UX Board:** `docs/design/d2-ux-flows-board/` (preview via `node scripts/serve-d2-board.mjs 4174`)

---

## 1. Core Thesis

In the final third of every night (*Thuluth al-Layl*, the last third between Maghrib and Fajr), Muslims wake quietly for Tahajjud and heartfelt dua. Yet waking up at 3 AM feels solitary — and millions carry heavy burdens alone during the day.

**Thuluth** connects the two halves of the Earth in real time:
- **Daytime senders (and 2 PM hackathon judges):** See where it is currently the Last Third of the Night on a live rotating **3D celestial world globe**, send an anonymous dua straight into that active night band, schedule tonight's local window (`.ics`), or enter a clearly badged **Preview 3 AM Watch**.
- **3 AM Night Watchers:** Light up their coarse city anonymously on the globe, pray through a calm **one-card-at-a-time Ameen deck** (zero feeds, zero comments, zero usernames), send live **Ameen light arcs** back across continents (*"And for you the same"*), and enter **Quiet Qiyam Mode**.

---

## 2. Non-Negotiable Product Invariants

1. **100% Accountless & Private Public PWA:** Zero sign-up, zero emails, zero usernames, zero exact GPS, zero Quran ID login. Senders own their duas solely via opaque device-held receipt tokens (`SHA-256` hashed server-side) and can hard-delete anytime.
2. **Anti-Doomscroll Craft:** One dua card at a time; no vanity follower counts, no comment threads, no infinite scrolling feed.
3. **AI Adab & Safety First:** Every dua passes deterministic pure-TS rules (`@final-third/adab-rules`) + Cloudflare Workers AI before touching live rotation. Spam/PII is gently soft-rejected (`nothing saved`); acute distress/self-harm is privately intercepted with immediate Care Sanctuary helplines and **never published or stored**.
4. **48-Hour Ephemeral Sky:** Active duas auto-expire after 48 hours so every night feels alive and fresh.
5. **Year-Round & Ramadan:** The Last Third happens 365 nights a year, peaking naturally during Ramadan and the Last 10 Nights (*Laylatul Qadr*).
6. **Zero Guilt & Zero Gamification:** No streaks, no missed-night badges, no pushy reminders, and no social comparison.
7. **Isolated Ops Security:** `apps/ops-pwa` (`08`–`09`) displays a distinct `--ops-surface: #22162B` header tint, `Cache-Control: no-store` badge, Cloudflare Access enforcement, and blocks offline caching of sensitive moderation queues.

---

## 3. Complete 9-Screen Surface Map

### Public PWA (`apps/public-pwa`)
1. **01 · Live 3D Globe (Daytime Mode):** Draggable 3D sphere, curved Dawn Copper night-shadow and pre-dawn glow, pulsing city beacons, great-circle Dua/Ameen comet arcs, tonight's local window + `.ics`, CTA to send dua or Preview 3 AM Watch.
2. **02 · Live 3D Globe (3 AM Local Night Mode):** Centers on user's meridian inside the golden band, subtle Fajr remaining pill (`FAJR IN HH:MM · YOUR BAND IS LIVE`), quiet presence confirmation, CTAs to Night Watch, Quiet Qiyam, & My Receipts.
3. **03 · Private Dua Composer + AI Adab Guardian:** Category chips (*Healing, Family, Guidance, Grief, Gratitude, Ummah, Quiet Struggle*), `<= 180` chars, coarse city selector + `"Somewhere on Earth"`, and all sub-states: *Compose*, *Submitting*, *Approved + Private Receipt*, *Soft-Rejected Rewrite*, *Borderline Hold Notice*, *Crisis Care Sanctuary*, and *Offline Blocked*.
4. **04 · Night Watch Single-Card Ameen Deck:** Single calm card (zero feeds), tactile *Say Ameen* button, idempotent per device, globe arc + *"And for you the same · وَلَكَ بِمِثْلٍ"* whisper, discreet `⚑ Flag` modal, and *All Caught Up* state.
5. **05 · My Private Duas & Receipts:** Live Ameen count & broad cities reached, copy/import private receipt token, open Zero-PII Share Card, 48h expired state, and immediate *Delete Now* confirmation.
6. **06 · Quiet Qiyam Companion:** OLED night mode, Dawn Copper Fajr progress arc, *Quran* tab (read-only passages + reciter audio), *Prophetic Duas* tab, bundled 10 offline passages, and 1 subtle optional **LaunchGood** closing card (*"Seal the night with hidden charity"*).
7. **07 · Zero-PII 9:16 Shareable Night Card:** Client-rendered dark-sky astrolabe PNG milestone card (zero dua text or identity) with Web Share API & PNG download, 100% offline-capable.

### Private Moderator Ops PWA (`apps/ops-pwa`)
8. **08 · Private Ops — Adab Review Inbox:** Borderline AI flags & user reports with Cloudflare Access gate (`401`/`403`), Approve / Remove / Confirm Crisis Hold modal with mandatory reason note, and zero offline cache.
9. **09 · Private Ops — Guardrail Telemetry, Controls & Immutable Audit Trail:** 24h AI Guardian counts, emergency region slow-mode/pause toggles with confirmation, append-only audit log (`sha256` fingerprints only), and read-only Judge Audit Showcase banner.

---

## 4. Responsive Layout Rules (`320px`, `390px`, `1280px`) & Thumb-Zone Architecture

| Breakpoint | Frame & Grid | Thumb-Zone & Primary Actions | Overflow & Tap Targets |
|---|---|---|---|
| **320 × 568** *(Narrow Mobile)* | Single-column flow (`padding: 13px 11px 15px`), globe canvas `210px` height, category chips wrap cleanly | Primary CTA pinned at bottom of main focal sheet/deck (`margin-top: auto`) within natural one-handed thumb sweep; secondary actions sit in a 2-col or stacked row below | **Strict `scrollWidth <= clientWidth` (0px horizontal overflow)**; every primary button, action chip, and icon action `>= 44px` height (`min-height: 44px`) |
| **390 × 844** *(Standard Mobile)* | Single-column editorial rhythm (`padding: 16px 15px 18px`), globe canvas `248px` height | Bottom-anchored primary action stack (`gap: 8px`) with secondary row (`1fr 1fr`); modals open as bottom-aligned or centered cards with `44px+` actions | Zero horizontal overflow; comfortable `12px` card spacing and `1.5` body line-height |
| **1280 × 800** *(Desktop)* | Two-column split on `01`/`02`/`04`/`07`/`08`/`09` (`1.15fr` visual/globe stage + `0.95fr` focal sheet or `360px` sidebar + workspace), centered `640px` editorial column on `03`/`05`/`06` | Primary CTA remains anchored at the base of the focal right-hand sheet or editorial card; top navigation bar stays clean without multi-row clutter | Max container width `1180px` inside desktop shell; keyboard shortcuts and focus outlines clearly visible |

---

## 5. Exact Component Hierarchy (All 9 Screens)

### `01 · Live 3D Globe (Daytime Mode)`
- `AppTopbar`: Brand lockup (`Thuluth` + `ثلث`) · Time preview/context badge (`DAYTIME WATCH`)
- `GlobeStage`: Live status pill (`LAST THIRD NOW · MAKKAH & CAIRO`) · Orthographic `<canvas>` 3D sphere · Whisper hint (`Drag globe to explore · 418 lights awake across 19 cities`)
- `HorizonSheet` (with 4 Dawn Copper reticle corners): Eyebrow (`TONIGHT IN <CITY>`) + Mono time pill (`02:34 – 04:51`) · Editorial headline (`Prayers are rising in the quiet dark right now.`) · Supporting copy · `CTAStack` (`Send a Private Dua` primary, `Preview 3 AM Watch` secondary, `+ Save .ics` ghost)

### `02 · Live 3D Globe (3 AM Local Night Mode)`
- `AppTopbar`: Brand lockup · Local meridian pill (`03:12 LOCAL`)
- `GlobeStage`: Live status pill (`FAJR IN 01:38 · YOUR BAND IS LIVE`) · `<canvas>` centered on user's meridian inside the Dawn Copper ribbon · Quiet beacon confirmation (`Your anonymous beacon is softly lit`)
- `HorizonSheet`: Eyebrow (`LOCAL NIGHT WATCH`) · Headline (`Your city is in the last third of the night.`) · Supporting copy · `CTAStack` (`Enter Night Watch` primary, `Quiet Qiyam` secondary, `My Receipts` ghost)

### `03 · Private Dua Composer + AI Adab Guardian`
- `AppTopbar`: `← Back` (`44px` hit target) · `PRIVATE DUA COMPOSER` · `AI ADAB` pill
- `ComposerCard` (state-switched body):
  - *Compose*: 7-chip category selector (`Healing`, `Family`, `Guidance`, `Grief`, `Gratitude`, `Ummah`, `Quiet Struggle`) · `<textarea maxlength="180">` · Meta row (`◌ <City> / Somewhere on Earth` selector + `N left` mono counter) · Privacy line (*"Zero accounts · Coarse city only · Auto-expires in 48h"*) · Primary CTA (`Send Into the Night`)
  - *Submitting*: `aria-busy="true"` card with calm spinner-free progress bar & disabled submit (`Guardian checking gently…`)
  - *Approved*: Celadon badge (`✓ AI ADAB PASSED · LIVE IN THE LAST THIRD`) · Confirmation copy · `ReceiptBox` (masked `thl_<shard>_••••<tail>`, copy button `44px`, *"Stored locally (SHA-256 hashed on server). Hard-delete anytime."*) · Dual CTA (`View My Receipts`, `Watch Arc`)
  - *Soft-Rejected*: Amber badge (`ADAB GUIDANCE · NOTHING SAVED`) · Exact reason guidance card · Preserved editable draft preview · Primary CTA (`Edit Gently & Retry`)
  - *Borderline Hold*: Neutral moonstone badge (`GUARDIAN REVIEW · HELD PRIVATELY`) · Explanation copy · Private receipt preview · CTA (`View My Receipts`)
  - *Crisis Care Sanctuary*: Quiet Rose badge (`CARE SANCTUARY · KEPT PRIVATE`) · Reassurance copy (*"Your words were kept completely private and were not posted or stored"*) · Helpline table (`SADAG 24h`, `988`, `UK NHS 111 / Samaritans`, `findahelpline.com`) · Primary CTA (`Sit in Quiet Qiyam`)
  - *Implementation (`P3`)*: Live at `/compose` in `apps/public-pwa` with `src/lib/storage/receipts.ts` (sole `localStorage` vault, `#import=` fragment export only), `src/lib/state/composer.ts`, `CareSanctuary.svelte`, and `ReceiptPanel.svelte`.

### `04 · Night Watch Single-Card Ameen Deck`
- `AppTopbar`: `NIGHT WATCH` · `FAJR · 01:38` (or `PREVIEW 3 AM WATCH` amber/copper badge when previewing)
- `DeckContextBar`: `CARD 01 / 03 · ONE AT A TIME` · `Zero feeds`
- `DuaCard` (reticle corners): Head (`CategoryChip` + `City · ago`) · `يَا رَبّ` · Editorial serif `<blockquote>` · Footer (`● 42 quiet Ameens tonight` + `⚑ Flag` button `>= 44px` hit target) · `AmeenWhisper` (`aria-live="polite"`): *"And for you the same · وَلَكَ بِمِثْلٍ"*
- `DeckActions`: Primary `Say Ameen` / `Ameen Sent · Arc Rising ✦` · Secondary row (`Next Quiet Dua →`, `Quiet Qiyam`)
- `FlagModal` (overlay dialog): Discreet report reason selector (`Inappropriate or off-topic`, `Personal contact info`, `Spam or promotion`) · `Submit Discreet Report` / `Cancel`
- *Implementation (`P4`)*: Live at `/watch` in `apps/public-pwa` with `src/lib/state/watch.ts`, `FlagModal.svelte`, idempotent `X-Device-Session` Ameen recording, `وَلَكَ بِمِثْلٍ` `aria-live="polite"` whisper, and calm `All Caught Up` / offline states.

### `05 · My Private Duas & Receipts`
- `AppTopbar`: `MY RECEIPTS` · `ON-DEVICE ONLY`
- `ImportReceiptBar`: Compact expandable or inline form for `thl_<shard>_...` token + `Import Receipt` button (`44px`) + inline validation message
- `ReceiptList`: Ephemeral cards showing category, coarse city, `48h` remaining / `Expired` badge, live Ameen count + broad cities reached, and action row (`Copy Token`, `Share Card`, `Delete Now` — all `>= 44px`)
- `DeleteConfirmModal`: Focus-trapped confirmation (*"Remove this dua permanently? It will be erased immediately from the active shard and this device."*) · `Delete Permanently` / `Keep Dua`
- *Implementation (`P4`)*: Live at `/my-duas` in `apps/public-pwa` with `src/lib/state/my-duas.ts`, `DeleteReceiptModal.svelte`, SHA-256 hash-only lookup (`POST /api/my-duas/lookup`), `#import=` fragment auto-import/copy, and immediate hard-delete (`DELETE /api/duas/:id`).

### `06 · Quiet Qiyam Companion`
- `AppTopbar`: `QUIET QIYAM` · `OLED NIGHT` (plus `OFFLINE READY` pill when offline)
- `FajrArcPanel`: Dawn Copper SVG horizon arc + tabular `01:38` · `UNTIL FAJR · 04:51`
- `ContentTabs`: Two-button `tablist` (`Quran` | `Prophetic Duas`, each `>= 44px`)
- `VerseOrDuaCard`: Surah/source eyebrow + `▶ Listen` / `❚❚ Pause` / `Loading audio…` / `Silent Reading` button · Arabic `Noto Naskh Arabic` text (`line-height: 1.98`) · English translation · Metadata footer (`Quran Foundation · Read-Only · Offline Cached`)
- `CharityWhisper` (optional, omitted cleanly on API error): *"Seal the night with hidden charity"* · `Optional · LaunchGood Emergency Relief`
- *Implementation (`P5`)*: Live at `/qiyam` in `apps/public-pwa` with `FajrArcPanel.svelte`, `CharityWhisper.svelte`, `src/lib/state/qiyam.ts`, and `src/lib/qiyam/offline-passages.ts` (10 bundled Quran night passages + 5 Prophetic night duas, plus offline navigation fallback in `src/service-worker.ts`).

### `07 · Zero-PII 9:16 Shareable Night Card`
- `AppTopbar`: `SHARE NIGHT CARD` · `ZERO PII`
- `ShareCardStage`: 9:16 Obsidian & Dawn Copper astrolabe `<canvas>` / rendered preview card displaying only watch timestamp, coarse city horizon, Fajr countdown, and aggregate Ameen milestone (never dua text or receipt tokens)
- `ZeroPiiGuaranteeBadge`: `"Verified Zero-PII · No dua text or identity included"`
- `ShareActions`: Primary `Share Card` (Web Share API, falls back to copy summary) · Secondary `Download PNG`
- *Implementation (`P5`)*: Live at `/share` in `apps/public-pwa` (also linked from `/my-duas`) with `src/lib/share/render-night-card.ts` (`1080×1920` 9:16 Canvas PNG exporter using `@final-third/design-tokens` with strictly zero dua text or personal identifiers, `navigator.share({ files })` + PNG download fallback).

### `08 · Private Ops — Adab Review Inbox (`apps/ops-pwa`)`
- `OpsTopbar`: `--ops-surface: #22162B` header background · `OPS · ADAB REVIEW INBOX` · `Cache-Control: no-store` badge · `Cloudflare Access` status pill
- `AccessGate` (when `401`/`403` unauthenticated): Full-screen lock panel explaining Cloudflare Access JWT enforcement (`aud` + `iss`), zero queue items rendered
- `QueueFilterBar`: Shard indicator (`EMEA` / `APAC` / `AMERICAS`) + pending count
- `FlaggedItemCard`: Redacted/held item text (moderator view only) + trigger source (`AI Flagged` / `User Report`) + timestamp + 3 explicit actions (`Approve`, `Remove`, `Confirm Crisis Hold` — each `>= 44px`)
- `OpsActionConfirmModal`: Mandatory reason note (`>= 5` chars) + `Confirm Decision` / `Cancel`

### `09 · Private Ops — Guardrail Telemetry, Controls & Immutable Audit Trail (`apps/ops-pwa`)`
- `OpsTopbar`: `--ops-surface: #22162B` header background · `OPS · GUARDRAIL TELEMETRY` · `Cache-Control: no-store` badge
- `JudgeShowcaseBanner` (when read-only Judge token active): `"READ-ONLY JUDGE AUDIT SHOWCASE · Write controls disabled"`
- `TelemetrySummaryGrid`: 24h counts (`Approved`, `Soft-Rejected`, `Held for Review`, `Crisis Intercepts`)
- `ShardControlsPanel`: Per-region (`EMEA`, `APAC`, `AMERICAS`) Slow-Mode & Emergency Pause toggles (`>= 44px` switches) triggering `OpsToggleConfirmModal` with mandatory reason note
- `ImmutableAuditTable`: Append-only rows (`Timestamp`, `Actor`, `Decision`, `Reason Code`, `Rule/Model Version`, `Shard`, `SHA-256 Fingerprint` — zero plaintext)

---

## 6. Complete 9-Screen State Matrix

| Screen | Happy | Loading | Empty | Error | Offline | Dawn / Boundary | `prefers-reduced-motion: reduce` |
|---|---|---|---|---|---|---|---|
| **01 · Globe (Day)** | Live globe, band, arcs, Horizon Sheet + `.ics` | Shimmer placeholder inside Horizon Sheet; static sphere outline | 0 active city beacons -> *"The night band is quiet right now — yours can be the first beacon."* | WS/API degraded pill (`Live arcs paused — cached solar window active`) | Cached solar window + `OFFLINE` pill; `Send a Private Dua` links to offline-blocked composer notice | Transitions smoothly to **02** when local Maghrib + 2/3 night begins | Static globe frame (drag still works), `0ms` transitions, static comet arcs |
| **02 · Globe (3 AM)** | Centered on user's meridian inside band; Fajr pill + 3 CTAs | Shimmer Fajr countdown & beacon status | 0 peer beacons in band -> local beacon glows gently alone | WS/API degraded pill; local countdown unaffected | Cached Fajr countdown + `Night Watch` (cached) & `Quiet Qiyam` active | At Fajr (`00:00`), calm banner *"Fajr has arrived — may your night prayer be accepted"* + return to Daytime | Static meridian render, zero beacon pulse animation, `0ms` fades |
| **03 · Composer & Adab** | 7 sub-states: `Compose`, `Submitting`, `Approved + Receipt`, `Soft-Rejected`, `Borderline Hold`, `Crisis Care Sanctuary` | `Submitting` (`aria-busy="true"`, disabled submit) | Empty textarea keeps `Send Into the Night` disabled or shows `TOO_SHORT` guidance | Network / `429` rate-limit / shard pause banner keeping draft intact | `Offline Blocked`: submit disabled; *"Sending requires a connection — your draft stays safely on this device"* | If Fajr passes mid-compose, dua still routes to currently active global Final Third shard | Instant state card swap (`0ms`), zero shake/slide animations |
| **04 · Ameen Deck** | `Card` -> `Ripple Sent` (*"And for you the same"*) + `Flag Modal` | Skeleton Dua card with hairline frame | `All Caught Up`: *"You have prayed through every active card in this watch."* + Quiet Qiyam CTA | Fetch error card with `Try Again` button (`44px`) | Shows cached deck batch with `OFFLINE` pill or calm offline notice if uncached | Dawn banner at Fajr offering `Return to Daytime` or `Quiet Qiyam` | Instant `Ameen Sent` confirmation, no vertical slide/pulse |
| **05 · My Receipts** | `Active list` + `Live count update` + `Import receipt` + `Delete confirm` + `Expired` | Skeleton receipt rows | *"No active private receipts on this device yet."* + `Send a Private Dua` CTA | Invalid import token error or delete retry banner | Local receipts still readable; *"Offline · Live Ameen counts refresh on reconnect"* | 48h expiry badge transitions active cards to `Expired` with clean remove button | Instant row removal & modal open (`0ms`) |
| **06 · Quiet Qiyam** | `Quran tab` + `Prophetic Duas tab` + `Audio playing` + `LaunchGood` card | Audio `Loading…` pill / skeleton verse fetch | Falls back to 10 bundled offline passages (never truly empty) | Audio error degrades to silent reading; LaunchGood error omits card cleanly | `OFFLINE READY` badge; all 10 Quran passages + Prophetic duas readable | At Fajr (`00:00`), arc completes and displays *"Fajr has arrived"* | Static Fajr progress arc, `0ms` tab transitions |
| **07 · Share Card** | `Preview` (9:16 zero-PII card) + `Share` + `PNG Download` | Rendering canvas placeholder (`Preparing 9:16 card…`) | Zero Ameens yet -> neutral Night Watch milestone card (*"Awake in the quiet third"*) | Share cancelled / canvas failure alert with retry | **100% offline-capable** client-side `<canvas>` export | Displays current or just-completed night window label | Static preview render, instant share/download feedback |
| **08 · Ops Inbox** | `Flagged list` + `Approve / Remove / Crisis Hold` confirm modal (`#22162B` + `no-store`) | Skeleton queue rows | *"Adab review inbox is clear — no borderline items awaiting review."* | Cloudflare Access `401`/`403` lock screen or API retry error | **Blocked offline** (`"Ops moderation requires an authenticated live connection — zero offline cache"`) | N/A (continuous 24/7 global shards) | Instant modal open/close (`0ms`) |
| **09 · Ops Telemetry** | 24h counts, Slow-Mode / Pause confirm modal, immutable audit table, `Judge Showcase` read-only banner | Skeleton metric tiles & audit rows | *"No guardrail events recorded in this 24-hour window."* | API error or `401`/`403` Access denied screen | **Blocked offline** (zero sensitive telemetry cached on disk) | N/A (rolling 24h UTC window) | Instant toggle modal & table updates (`0ms`) |

---

## 7. Exact Respectful Micro-Copy & Moderation Guidance Table

### Core Trust & Empty / Boundary Copy
| Surface / Context | Exact Locked Copy |
|---|---|
| Privacy Promise (`03` Compose) | `Zero accounts · Coarse city only · Auto-expires in 48h` |
| Private Receipt Hint (`03` / `05`) | `Stored locally (SHA-256 hashed on server). Hard-delete anytime.` |
| Ameen Ripple Confirmation (`04`) | `Ameen Sent · Arc Rising ✦` / `And for you the same · وَلَكَ بِمِثْلٍ` |
| Borderline Hold Notice (`03`) | `A human guardian is gently checking your dua before it enters the live night watch. Your private receipt is already saved on this device.` |
| Empty Globe Beacons (`01` / `02`) | `The night band is quiet right now — yours can be the first beacon.` |
| All Caught Up (`04`) | `You have prayed through every active card in this watch. Sit in Quiet Qiyam or return a little later.` |
| Dawn Transition (`02` / `04` / `06`) | `Fajr has arrived — may your night prayer and quiet duas be accepted.` |
| LaunchGood Closing Card (`06`) | `Seal the night with hidden charity` · `Optional · LaunchGood Emergency Relief` |
| Zero-PII Share Guarantee (`07`) | `Zero dua text · Zero identity · Built on-device` |
| Ops Read-Only Judge Banner (`09`) | `READ-ONLY JUDGE AUDIT SHOWCASE · Write controls disabled` |

### Layer 1 (`@final-third/adab-rules`) & Layer 2 (Workers AI) Soft-Rejection Guidance Copy (`ADAB GUIDANCE · NOTHING SAVED`)
| Reason Code | Heading | Warm Guidance Copy (Draft Preserved, Nothing Saved) |
|---|---|---|
| `TOO_SHORT` | `Add a few gentle words.` | `Please write at least 10 characters so others in the night watch know how to say Ameen with you. Nothing was saved.` |
| `TOO_LONG` | `Keep it brief for the quiet card.` | `Please trim your dua to 180 characters or fewer so it rests comfortably on a single Night Watch card. Nothing was saved.` |
| `CONTAINS_LINK_OR_HANDLE` | `Keep the space free of links.` | `For everyone's calm and safety, please remove links, handles, or external invites before sending. Nothing was saved.` |
| `CONTAINS_PII` | `Let's keep this private and safe.` | `Our guardian noticed a phone number, email, or account detail in your note. Use initials or "a loved one" instead — nothing was saved or logged.` |
| `COMMERCIAL_OR_SPAM` | `This space is only for sincere dua.` | `Please share a genuine, heartfelt supplication without promotions, fundraising asks, or repeated text. Nothing was saved.` |
| `PROFANITY_OR_ABUSE` | `Please soften your wording.` | `This space is held in adab and gentleness. Please rephrase without harsh or hurtful words — nothing was saved.` |
| `AI_ADAB_LAYER2` *(Workers AI)* | `Let's hold this gently in adab.` | `Our guardian noticed wording that may feel harsh, sectarian, or identifying. Rephrase with quiet sincerity and try again — nothing was saved.` |

### Crisis Care Sanctuary (`03 · CARE SANCTUARY · KEPT PRIVATE`)
- **Headline:** `You do not have to carry tonight alone.`
- **Reassurance Copy:** `Your words were kept completely private and were not posted or stored. Please reach a caring human voice right now:`
- **Verified Helplines (Always Rendered):**
  - **SADAG 24h Crisis Line (ZA):** `0800 567 567`
  - **988 Suicide & Crisis Lifeline (US / CA):** `Call or Text 988`
  - **UK NHS / Samaritans:** `NHS 111 · Samaritans 116 123`
  - **International:** `findahelpline.com`
- **Primary Sanctuary Action:** `Sit in Quiet Qiyam`

---

## 8. Keyboard Navigation, Focus Management & `aria-live` Specification

1. **Visible Focus Ring:** Every interactive button, chip, link, textarea, tab, and canvas control uses `2px solid var(--border-interactive)` (`#6F788C`, `4.19:1` against card surface) with `outline-offset: 2px` on `:focus-visible`.
2. **Logical `Tab` Order:**
   - Topbar navigation / back control -> Primary stage or tablist -> Main card controls (chips, textarea, flag button, receipt copy/delete) -> Bottom thumb-zone primary CTA -> Secondary actions.
   - `06 · Quiet Qiyam` tabs follow standard `role="tablist"` / `role="tab"` (`aria-selected`) with `ArrowLeft` / `ArrowRight` support.
   - `01`/`02` Globe `<canvas>` provides keyboard `ArrowLeft`/`ArrowRight` meridian rotation (`tabindex="0"` + `aria-label`) alongside drag pointer capture.
3. **Modal Focus Trap & `Escape`:**
   - Applies to `04` Flag Modal, `05` Delete Confirm Modal, `08` Approve/Remove/Crisis Hold Modal, and `09` Slow-Mode/Pause Confirm Modal.
   - Opening a modal moves focus to the first interactive element inside the dialog (`role="dialog"`, `aria-modal="true"`, `aria-labelledby`), traps `Tab` / `Shift+Tab` inside the modal, closes cleanly on `Escape`, and restores focus to the triggering button.
4. **`aria-live="polite"` Announcements:**
   - **Globe (`01`/`02`):** Announces band status changes and launched Dua/Ameen comet arcs (`"Comet arc rising toward Makkah & Cairo"`).
   - **Composer (`03`):** Announces AI Adab verdict transitions (`"Dua approved and live in the last third of the night"`, `"Adab guidance: nothing saved"`, `"Care Sanctuary opened privately"`).
   - **Ameen Deck (`04`):** Announces *"Ameen sent — And for you the same"* and deck card transitions (`"Showing card 2 of 3"`).
   - **Receipts (`05`) & Share (`07`):** Announces live Ameen increments, token copy, permanent deletion, and PNG export completion.
   - **Ops (`08`/`09`):** Announces moderation resolution (`"Audit event recorded — item resolved"`) and shard control updates.
