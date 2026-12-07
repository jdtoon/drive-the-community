/**
 * Interactive UI screen renderers for all 4 core Public PWA screens across
 * Directions A (Kairouan), B (Obsidian), and C (Astrolabe).
 */

import { SAMPLE_DUAS } from "./directions.js";

/** Return direction-specific ornamental corner markup for cards. */
function cardOrnament(directionId) {
  if (directionId === "kairouan") {
    return `
      <span class="ornament-corner tl" aria-hidden="true">✦</span>
      <span class="ornament-corner tr" aria-hidden="true">✦</span>
      <span class="ornament-corner bl" aria-hidden="true">✦</span>
      <span class="ornament-corner br" aria-hidden="true">✦</span>
    `;
  }
  if (directionId === "obsidian") {
    return `
      <span class="reticle-corner tl" aria-hidden="true"></span>
      <span class="reticle-corner tr" aria-hidden="true"></span>
      <span class="reticle-corner bl" aria-hidden="true"></span>
      <span class="reticle-corner br" aria-hidden="true"></span>
    `;
  }
  return `<span class="stone-sheen" aria-hidden="true"></span>`;
}

/** Screen 01 / 02 — Live 3D Celestial World Globe (Daytime & 3 AM Night Modes). */
export function renderGlobeScreen(direction, state) {
  const isNight = state.globeMode === "night";
  return `
    <div class="phone-screen screen-globe" data-direction="${direction.id}">
      <header class="app-topbar">
        <div class="brand-lockup">
          <span class="brand-latin">The Final Third</span>
          <span class="brand-arabic" lang="ar" dir="rtl">ثلث</span>
        </div>
        <div class="mode-pills" role="group" aria-label="Time of day preview">
          <button
            type="button"
            class="mini-pill ${!isNight ? "is-active" : ""}"
            data-action="set-globe-mode"
            data-mode="day"
          >Daytime</button>
          <button
            type="button"
            class="mini-pill ${isNight ? "is-active" : ""}"
            data-action="set-globe-mode"
            data-mode="night"
          >3 AM</button>
        </div>
      </header>

      <div class="globe-stage">
        <div class="band-status-pill">
          <span class="live-dot" aria-hidden="true"></span>
          <span class="mono-text">${
            isNight ? "FAJR IN 01:38 · YOUR BAND IS LIVE" : "FINAL THIRD NOW · MAKKAH & CAIRO"
          }</span>
        </div>
        <canvas
          class="globe-canvas"
          data-globe-direction="${direction.id}"
          aria-label="Interactive 3D world globe showing the live Last Third of the Night twilight band"
        ></canvas>
        <p class="globe-hint">Drag globe to explore · 418 lights awake across 19 cities</p>
      </div>

      <section class="horizon-sheet">
        ${cardOrnament(direction.id)}
        <div class="sheet-meta-row">
          <span class="eyebrow-tag">${isNight ? "LOCAL NIGHT WATCH" : "TONIGHT IN JOHANNESBURG"}</span>
          <span class="mono-pill">${isNight ? "03:12 LOCAL" : "02:34 – 04:51"}</span>
        </div>
        <h3 class="screen-heading">
          ${
            isNight
              ? "Your city is inside the Final Third."
              : "Prayers are rising in the quiet dark right now."
          }
        </h3>
        <p class="screen-copy">
          ${
            isNight
              ? "Your anonymous beacon is softly lit. Whisper Ameen for a stranger, or enter stillness."
              : "Send an anonymous dua directly into the active night band — zero accounts, 48-hour sky."
          }
        </p>
        <div class="cta-stack">
          <button type="button" class="btn-primary" data-action="pulse-globe">
            ${isNight ? "Enter Night Watch" : "Send a Private Dua"}
          </button>
          <div class="cta-row">
            <button type="button" class="btn-secondary" data-action="jump-screen" data-target="${
              isNight ? "qiyam" : "dua"
            }">
              ${isNight ? "Quiet Qiyam" : "Preview 3 AM Watch"}
            </button>
            <button type="button" class="btn-ghost" data-action="ics-toast">
              ${isNight ? "My Receipts" : "+ Save .ics"}
            </button>
          </div>
        </div>
      </section>
    </div>
  `;
}

/** Screen 04 — Night Watch Single-Card Ameen Deck. */
export function renderDuaCardScreen(direction, state) {
  const dua = SAMPLE_DUAS[state.duaIndex % SAMPLE_DUAS.length];
  const saidAmeen = Boolean(state.ameenMap[`${direction.id}:${dua.id}`]);
  const count = dua.ameens + (saidAmeen ? 1 : 0);

  return `
    <div class="phone-screen screen-dua" data-direction="${direction.id}">
      <header class="app-topbar">
        <div class="brand-lockup">
          <span class="eyebrow-tag">NIGHT WATCH</span>
        </div>
        <span class="mono-pill">FAJR · 01:38</span>
      </header>

      <div class="deck-context-bar">
        <span class="deck-counter mono-text">CARD 0${(state.duaIndex % SAMPLE_DUAS.length) + 1} / 03 · ONE AT A TIME</span>
        <span class="deck-silence">Zero feeds</span>
      </div>

      <article class="dua-card ${saidAmeen ? "is-ameened" : ""}">
        ${cardOrnament(direction.id)}
        <div class="dua-card-head">
          <span class="category-chip">${dua.category}</span>
          <span class="dua-origin mono-text">${dua.city} · ${dua.ago}</span>
        </div>

        <p class="dua-bismillah" lang="ar" dir="rtl">يَا رَبّ</p>

        <blockquote class="dua-body">“${dua.text}”</blockquote>

        <div class="dua-footer-meta">
          <span class="ameen-tally">
            <span class="tally-dot" aria-hidden="true"></span>
            <strong class="mono-text">${count}</strong> quiet Ameens tonight
          </span>
          <button type="button" class="flag-link" data-action="flag-notice" title="Discreetly report for Adab review">
            ⚑ Flag
          </button>
        </div>

        <div class="ameen-whisper ${saidAmeen ? "is-visible" : ""}" aria-live="polite">
          <span>And for you the same</span>
          <span class="arabic-inline" lang="ar" dir="rtl">وَلَكَ بِمِثْلٍ</span>
        </div>
      </article>

      <div class="deck-actions">
        <button
          type="button"
          class="btn-primary btn-ameen ${saidAmeen ? "is-confirmed" : ""}"
          data-action="say-ameen"
          data-direction-id="${direction.id}"
          data-dua-id="${dua.id}"
        >
          ${saidAmeen ? "Ameen Sent · Arc Rising ✦" : "Say Ameen"}
        </button>
        <div class="cta-row">
          <button type="button" class="btn-secondary" data-action="next-dua">
            Next Quiet Dua →
          </button>
          <button type="button" class="btn-ghost" data-action="jump-screen" data-target="qiyam">
            Quiet Qiyam
          </button>
        </div>
      </div>
    </div>
  `;
}

/** Screen 03 — Private Dua Composer + all 4 AI Adab Guardian states. */
export function renderComposerScreen(direction, state) {
  const adabState = state.adabState;
  const categories = ["Healing", "Family", "Guidance", "Grief", "Gratitude", "Quiet Struggle"];
  const textValue = state.composerText;
  const remaining = Math.max(0, 180 - textValue.length);

  let bodyMarkup = "";
  if (adabState === "compose") {
    bodyMarkup = `
      <div class="composer-card">
        ${cardOrnament(direction.id)}
        <div class="chip-grid" role="group" aria-label="Dua category">
          ${categories
            .map(
              (cat) => `
              <button
                type="button"
                class="category-chip interactive-chip ${state.selectedCategory === cat ? "is-selected" : ""}"
                data-action="select-category"
                data-category="${cat}"
              >${cat}</button>
            `,
            )
            .join("")}
        </div>

        <label class="sr-only" for="dua-input-${direction.id}">Write your private dua</label>
        <textarea
          id="dua-input-${direction.id}"
          class="dua-textarea"
          maxlength="180"
          rows="4"
          data-action="edit-dua"
        >${textValue}</textarea>

        <div class="composer-meta-row">
          <span class="city-badge">◌ Cape Town · Coarse city only</span>
          <span class="mono-text char-count">${remaining} left</span>
        </div>
      </div>

      <p class="privacy-note">
        100% accountless. Your private receipt key stays only on this device so you can see Ameens or delete anytime.
      </p>

      <button type="button" class="btn-primary" data-action="set-adab-state" data-adab="approved">
        Send Into the Night
      </button>
    `;
  } else if (adabState === "approved") {
    bodyMarkup = `
      <div class="state-card state-approved">
        ${cardOrnament(direction.id)}
        <span class="status-badge badge-qiyam">✓ AI ADAB PASSED · LIVE IN FINAL THIRD</span>
        <h3 class="screen-heading">Your dua is rising over Makkah & Cairo.</h3>
        <p class="screen-copy">
          Active for 48 hours on the EMEA night shard. Zero personal details were stored.
        </p>
        <div class="receipt-box">
          <span class="eyebrow-tag">ON-DEVICE PRIVATE RECEIPT</span>
          <code class="mono-text">thl_emea_9f3c••••8a21</code>
          <span class="receipt-hint">Stored locally (SHA-256 hashed on server). Hard-delete anytime.</span>
        </div>
        <div class="cta-row">
          <button type="button" class="btn-primary" data-action="set-adab-state" data-adab="compose">
            View My Receipts
          </button>
          <button type="button" class="btn-secondary" data-action="jump-screen" data-target="globe">
            Watch Arc
          </button>
        </div>
      </div>
    `;
  } else if (adabState === "soft-reject") {
    bodyMarkup = `
      <div class="state-card state-guidance">
        ${cardOrnament(direction.id)}
        <span class="status-badge badge-guidance">ADAB GUIDANCE · NOTHING SAVED</span>
        <h3 class="screen-heading">Let’s keep this private and safe.</h3>
        <p class="screen-copy">
          Our guardian noticed a phone number or full name in your note. For everyone’s dignity, we did not save or log your text.
        </p>
        <div class="guidance-tip">
          <strong>Gentle suggestion:</strong> Write “my sister” or “a loved one” instead of a full name or contact detail.
        </div>
        <button type="button" class="btn-primary" data-action="set-adab-state" data-adab="compose">
          Edit Gently & Retry
        </button>
      </div>
    `;
  } else {
    bodyMarkup = `
      <div class="state-card state-crisis">
        ${cardOrnament(direction.id)}
        <span class="status-badge badge-crisis">CARE SANCTUARY · KEPT PRIVATE</span>
        <h3 class="screen-heading">You do not have to carry tonight alone.</h3>
        <p class="screen-copy">
          It sounds like tonight feels unbearably heavy. Your words were kept completely private and were not posted or stored. Please reach a caring human voice right now:
        </p>
        <div class="helpline-list">
          <div class="helpline-row">
            <span>SADAG 24h Crisis Line (ZA)</span>
            <strong class="mono-text">0800 567 567</strong>
          </div>
          <div class="helpline-row">
            <span>988 Lifeline (US / CA)</span>
            <strong class="mono-text">Call / Text 988</strong>
          </div>
          <div class="helpline-row">
            <span>International Support</span>
            <strong class="mono-text">findahelpline.com</strong>
          </div>
        </div>
        <button type="button" class="btn-secondary" data-action="jump-screen" data-target="qiyam">
          Sit in Quiet Qiyam
        </button>
      </div>
    `;
  }

  return `
    <div class="phone-screen screen-composer" data-direction="${direction.id}">
      <header class="app-topbar">
        <div class="brand-lockup">
          <span class="eyebrow-tag">PRIVATE DUA COMPOSER</span>
        </div>
        <span class="mono-pill">AI ADAB</span>
      </header>

      <div class="adab-switcher" role="group" aria-label="AI Adab Guardian states">
        ${[
          ["compose", "Compose"],
          ["approved", "Approved"],
          ["soft-reject", "Rewrite"],
          ["crisis", "Crisis"],
        ]
          .map(
            ([key, label]) => `
            <button
              type="button"
              class="mini-pill ${adabState === key ? "is-active" : ""}"
              data-action="set-adab-state"
              data-adab="${key}"
            >${label}</button>
          `,
          )
          .join("")}
      </div>

      <div class="composer-body">${bodyMarkup}</div>
    </div>
  `;
}

/** Screen 06 — Quiet Qiyam Companion (OLED stillness, Fajr arc, Quran verse & subtle LaunchGood). */
export function renderQiyamScreen(direction, state) {
  const audioPlaying = Boolean(state.audioPlaying);
  return `
    <div class="phone-screen screen-qiyam" data-direction="${direction.id}">
      <header class="app-topbar">
        <div class="brand-lockup">
          <span class="eyebrow-tag">QUIET QIYAM</span>
        </div>
        <span class="mono-pill qiyam-pill">OLED NIGHT</span>
      </header>

      <div class="fajr-arc-panel">
        <svg class="fajr-arc-svg" viewBox="0 0 220 96" role="img" aria-label="Fajr progress arc: 1 hour 38 minutes remaining">
          <path class="arc-track" d="M 22 84 A 88 88 0 0 1 198 84" fill="none" stroke-width="3" stroke-linecap="round" />
          <path class="arc-progress" d="M 22 84 A 88 88 0 0 1 154 20" fill="none" stroke-width="3.5" stroke-linecap="round" />
          <circle class="arc-sun-dot" cx="154" cy="20" r="4.5" />
        </svg>
        <div class="fajr-readout">
          <span class="fajr-time mono-text">01:38</span>
          <span class="fajr-label">UNTIL FAJR · 04:51</span>
        </div>
      </div>

      <article class="verse-card">
        ${cardOrnament(direction.id)}
        <div class="verse-header">
          <span class="eyebrow-tag">SURAH AL-MUZZAMMIL · 73:2–3</span>
          <button
            type="button"
            class="audio-btn ${audioPlaying ? "is-playing" : ""}"
            data-action="toggle-audio"
          >
            ${audioPlaying ? "❚❚ Pause · 0:18" : "▶ Listen"}
          </button>
        </div>
        <p class="quran-arabic" lang="ar" dir="rtl">
          قُمِ اللَّيْلَ إِلَّا قَلِيلًا ۝ نِّصْفَهُ أَوِ انقُصْ مِنْهُ قَلِيلًا
        </p>
        <p class="quran-translation">
          “Stand in prayer by night, except a little — half of it, or subtract from it a little.”
        </p>
        <div class="verse-meta">
          <span>Quran Foundation · Read-Only · Offline Cached</span>
        </div>
      </article>

      <div class="prophetic-note">
        <span class="eyebrow-tag">PROPHETIC NIGHT DUA</span>
        <p>“O Allah, to You belongs all praise; You are the Light of the heavens and the earth…”</p>
      </div>

      <aside class="charity-whisper">
        <div>
          <span class="charity-title">Seal the night with hidden charity</span>
          <span class="charity-sub">Optional · LaunchGood Emergency Relief</span>
        </div>
        <span class="charity-arrow" aria-hidden="true">↗</span>
      </aside>
    </div>
  `;
}

/** Dispatch screen renderer by screen key. */
export function renderScreen(screenKey, direction, state) {
  switch (screenKey) {
    case "globe":
      return renderGlobeScreen(direction, state);
    case "dua":
      return renderDuaCardScreen(direction, state);
    case "composer":
      return renderComposerScreen(direction, state);
    case "qiyam":
      return renderQiyamScreen(direction, state);
    default:
      return renderGlobeScreen(direction, state);
  }
}
