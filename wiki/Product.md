# Product Specification — Thuluth (*ثلث*)

> **UX Spec Status:** **LOCKED** in Issue [`D2`](https://github.com/jdtoon/drive-the-community/issues/8)  
> **Visual Identity:** Direction B — *Obsidian Moonstone & Dawn Copper* ([Design-Direction.md](./Design-Direction.md))  
> **Interactive UX Board:** `docs/design/d2-ux-flows-board/` (preview via `node scripts/serve-d2-board.mjs 4174`)

---

## 1. Core Thesis

In the final third of every night (*Thuluth al-Layl*, the last third between Maghrib and Fajr), Muslims wake for Tahajjud and heartfelt dua. Yet waking up at 3 AM feels solitary — and millions carry heavy burdens alone during the day.

**Thuluth** connects the two halves of the Earth in real time:
- **Daytime senders (and 2 PM hackathon judges):** See where it is currently the Last Third of the Night on a live rotating **3D celestial world globe**, send an anonymous dua straight into that active night band, schedule tonight's local window (`.ics`), or open a labelled **Preview**.
- **3 AM Night Watchers:** Light up their coarse city anonymously on the globe, pray through a **one-card-at-a-time Ameen deck** (zero feeds, zero comments, zero usernames), send live **Ameen light arcs** back across continents (*"And for you the same"*), and open **Qiyam**.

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
1. **01 · Home (day):** globe, My city / Makkah / Madinah, city, tonight's window, Make dua, Remind me (`.ics`), Preview.
2. **02 · Home (night):** same layout during the last third, with the time left until Fajr, Say Ameen and Make dua.
3. **03 · Make dua:** text box (`<= 180`), category chips, show or hide city, Send. Results: sent, held for a moderator, asked to reword, Crisis Care. "How this works" explains the AI check.
4. **04 · Ameen:** one dua at a time. Ameen, Next, Report.
5. **05 · My Duas:** Ameen count and time left, Share, Copy link, Delete, Import.
6. **06 · Qiyam:** time until Fajr, Quran and Duas tabs, LaunchGood link.
7. **07 · Share:** image with no dua text or identity. Share or Save image.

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

Copy rules for screens 01–07 (`D4`): plain words, one short line per screen, Arabic terms without adjectives. The app is **Thuluth**; "The last third of the night" is the motto. Makkah and Madinah controls always stay.

### `01` / `02 · Home`
- `PublicShell`: `Thuluth` + `ثلث` + motto · `Offline` when offline · `Preview · Exit` in preview · nav `Home` / `Ameen` / `My Duas` / `Qiyam`
- `CelestialGlobe`: canvas + `My city` / `Makkah` / `Madinah`
- `HorizonSheet`: city + `Change` · window (day) or `Fajr in …` (night) · day: `Make dua`, `Remind me`, `Preview` · night/preview: `Say Ameen`, `Make dua`

### `03 · Make dua`
- Text box · category chips · city / `Hide city` · `Send` · `How this works` (`HowItWorks.svelte`)
- `ReceiptPanel.svelte`: `Dua sent.` (held: `A moderator will check it first.`) · `My Duas`, `Copy link`, `Make another`
- `CareSanctuary.svelte`: see Crisis Care below

### `04 · Ameen`
- `WatchDuaCard.svelte`: dua · city · age · Ameen count · `Ameen` / `Ameen ✓` · `Next` · `Report` (`FlagModal.svelte`). After Ameen: `وَلَكَ بِمِثْلٍ`, announced politely.
- Idempotent through `X-Device-Session`.

### `05 · My Duas`
- Card per dua: text, `N Ameens · Nh left`, `Share`, `Copy link`, `Delete` (confirmed) · `Import`
- `src/lib/storage/receipts.ts` is the only `localStorage` vault; lookups send SHA-256 hashes; links use the `#import=` fragment.

### `06 · Qiyam`
- `FajrArcPanel` · `Quran` / `Duas` tabs · `Listen` · `CharityLink` (`Give on LaunchGood ↗`, omitted on API error)
- 10 bundled Quran passages and 5 duas for offline use.

### `07 · Share`
- `1080×1920` canvas (`render-night-card.ts`), never dua text or receipt tokens · `Share` · `Save image`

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
| **01 · Home (day)** | Globe, city, window, 3 actions | Static globe | Globe without cities | API failure leaves solar data working | `Offline` label; local solar data | Switches to **02** | Still globe, drag works |
| **02 · Home (night)** | Fajr countdown, Say Ameen, Make dua | Static globe | Globe without other cities | API failure leaves countdown working | `Offline` label; local solar data | `The last third has ended` | Still globe |
| **03 · Make dua** | Form, sent, held, reword, Crisis Care | Submit disabled | `Send` disabled | Message, draft kept | `Send` disabled, draft kept | Dua goes to the active region | Instant swaps |
| **04 · Ameen** | Dua, Ameen, Next, Report | Skeleton card | `No more duas right now.` | Message + `Try again` | Loaded duas stay readable | No change | Instant confirmation |
| **05 · My Duas** | Cards with live counts | Cards from the device | `No duas yet.` | Message | Device copies readable | Expired after 48h | Instant |
| **06 · Qiyam** | Quran, Duas, audio | Bundled passages | Never empty | Silent reading; LaunchGood link omitted | Bundled passages readable | Arc completes | Static arc |
| **07 · Share** | Image, Share, Save image | Canvas renders on load | `Awake tonight` | Message | Works offline | Current window | Static |
| **08 · Ops Inbox** | `Flagged list` + `Approve / Remove / Crisis Hold` confirm modal (`#22162B` + `no-store`) | Skeleton queue rows | *"Adab review inbox is clear — no borderline items awaiting review."* | Cloudflare Access `401`/`403` lock screen or API retry error | **Blocked offline** (`"Ops moderation requires an authenticated live connection — zero offline cache"`) | N/A (continuous 24/7 global shards) | Instant modal open/close (`0ms`) |
| **09 · Ops Telemetry** | 24h counts, Slow-Mode / Pause confirm modal, immutable audit table, `Judge Showcase` read-only banner | Skeleton metric tiles & audit rows | *"No guardrail events recorded in this 24-hour window."* | API error or `401`/`403` Access denied screen | **Blocked offline** (zero sensitive telemetry cached on disk) | N/A (rolling 24h UTC window) | Instant toggle modal & table updates (`0ms`) |

---

## 7. Exact Respectful Micro-Copy & Moderation Guidance Table

### Core Trust & Empty / Boundary Copy
| Surface / Context | Exact Locked Copy |
|---|---|
| Privacy line (`03`) | `Anonymous. Others will read it and say Ameen.` |
| Held (`03`) | `A moderator will check it first.` |
| After Ameen (`04`) | `وَلَكَ بِمِثْلٍ` / `And for you the same` |
| No more cards (`04`) | `No more duas right now.` |
| Empty (`05`) | `No duas yet.` |
| LaunchGood (`06`) | `Give on LaunchGood ↗` |
| Ops Read-Only Judge Banner (`09`) | `READ-ONLY JUDGE AUDIT SHOWCASE · Write controls disabled` |

### Soft-rejection copy (`rejectionMessage` in `src/lib/state/composer.ts`)
The app shows this fixed copy followed by `Your dua is still here.` It never shows text written by the AI.

| Reason code | Copy |
|---|---|
| `TOO_SHORT` | `Write a few more words.` |
| `TOO_LONG` | `Keep it under 180 characters.` |
| `CONTAINS_LINK_OR_HANDLE` | `Remove links and usernames.` |
| `CONTAINS_PII` | `Remove phone numbers, emails or bank details.` |
| `COMMERCIAL_OR_SPAM` | `This looks like an advert or spam. Please change the wording.` |
| `PROFANITY_OR_ABUSE` | `Remove swearing or insults.` |
| Any other | `This can't be posted. Please change the wording.` |

### Crisis Care (`03`)
- **Headline:** `You are not alone.`
- **Copy:** `Your dua was not posted or saved. If you might hurt yourself, please talk to someone now.`
- **Helplines (always shown):** SADAG (South Africa) `0800 567 567` · 988 (US) · `findahelpline.com`
- **Actions:** `Read Quran`, `Back`

---

## 8. Keyboard Navigation, Focus Management & `aria-live` Specification

1. **Visible Focus Ring:** Every interactive button, chip, link, textarea, tab, and canvas control uses `2px solid var(--border-interactive)` (`#6F788C`, `4.19:1` against card surface) with `outline-offset: 2px` on `:focus-visible`.
2. **Logical `Tab` Order:**
   - Topbar navigation / back control -> Primary stage or tablist -> Main card controls (chips, textarea, flag button, receipt copy/delete) -> Bottom thumb-zone primary CTA -> Secondary actions.
   - `06 · Qiyam` tabs follow standard `role="tablist"` / `role="tab"` (`aria-selected`) with `ArrowLeft` / `ArrowRight` support.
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
