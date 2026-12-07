/**
 * Public PWA screen renderers (01, 02, 03, 04) + re-exports for (05, 06, 07).
 * Locked to Direction B (Obsidian Moonstone & Dawn Copper).
 */

import {
  CRISIS_HELPLINES,
  DUA_CATEGORIES,
  FLAG_REASONS,
  SAMPLE_DUAS,
  SOFT_REJECT_REASONS,
} from "./copy-data.js";
import {
  renderQiyamScreen,
  renderReceiptsScreen,
  renderShareCardScreen,
} from "./screens-public-more.js";

export function reticleCorners() {
  return `
    <span class="reticle-corner tl" aria-hidden="true"></span>
    <span class="reticle-corner tr" aria-hidden="true"></span>
    <span class="reticle-corner bl" aria-hidden="true"></span>
    <span class="reticle-corner br" aria-hidden="true"></span>
  `;
}

function stateBanner(type, text) {
  return `<div class="edge-banner edge-${type}" role="status">${text}</div>`;
}

/** Screens 01 (Daytime) & 02 (3 AM Local Night) — Live 3D Celestial Globe. */
export function renderGlobeScreen(screenId, state) {
  const isNight = screenId === "02";
  const st = state.screenState;
  const isLoading = st === "loading";
  const isEmpty = st === "empty";
  const isError = st === "error";
  const isOffline = st === "offline";
  const isDawn = st === "dawn";

  let statusText = isNight
    ? "FAJR IN 01:38 · YOUR BAND IS LIVE"
    : "FINAL THIRD NOW · MAKKAH & CAIRO";
  if (isEmpty) statusText = isNight ? "YOUR BEACON IS LIT · QUIET BAND" : "QUIET BAND · 0 BEACONS";
  if (isError) statusText = "LIVE ARCS PAUSED · SOLAR WINDOW ACTIVE";
  if (isOffline) statusText = "OFFLINE · CACHED SOLAR WINDOW";
  if (isDawn) {
    statusText = isNight
      ? "FAJR REACHED · TRANSITIONING TO DAYTIME"
      : "MAGHRIB APPROACHING · NIGHT BAND SOON";
  }

  let banner = "";
  if (isError) banner = stateBanner("guidance", "Live arcs paused — cached solar window active.");
  if (isOffline) {
    banner = stateBanner(
      "muted",
      "Offline mode — local solar window stays available; sending requires a connection.",
    );
  }
  if (isDawn && isNight) {
    banner = stateBanner(
      "qiyam",
      "Fajr has arrived — may your night prayer and quiet duas be accepted.",
    );
  } else if (isDawn && !isNight) {
    banner = stateBanner(
      "guidance",
      "Window boundary — your local Last Third opens tonight at 02:34.",
    );
  }

  const sheetBody = isLoading
    ? `
      <div class="skeleton-line w-40"></div>
      <div class="skeleton-line w-85 h-lg"></div>
      <div class="skeleton-line w-70"></div>
      <div class="cta-stack">
        <button type="button" class="btn-primary" disabled>Loading Local Window…</button>
      </div>
    `
    : `
      <div class="sheet-meta-row">
        <span class="eyebrow-tag">${isNight ? "LOCAL NIGHT WATCH" : "TONIGHT IN JOHANNESBURG"}</span>
        <span class="mono-pill">${isNight ? "03:12 LOCAL" : "02:34 – 04:51"}</span>
      </div>
      <h3 class="screen-heading">
        ${
          isDawn && isNight
            ? "Fajr has arrived over your horizon."
            : isEmpty
              ? "The night band is quiet right now."
              : isNight
                ? "Your city is inside the Final Third."
                : "Prayers are rising in the quiet dark right now."
        }
      </h3>
      <p class="screen-copy">
        ${
          isEmpty
            ? "Yours can be the first beacon — send a quiet dua or enter stillness."
            : isNight
              ? "Your anonymous beacon is softly lit. Whisper Ameen for a stranger, or enter stillness."
              : "Send an anonymous dua directly into the active night band — zero accounts, 48-hour sky."
        }
      </p>
      <div class="cta-stack">
        <button
          type="button"
          class="btn-primary"
          data-action="${isNight ? "jump-screen" : isOffline ? "jump-screen" : "pulse-globe"}"
          data-target="${isNight && isDawn ? "01" : isNight ? "04" : "03"}"
        >
          ${isNight ? (isDawn ? "Return to Daytime View" : "Enter Night Watch") : "Send a Private Dua"}
        </button>
        <div class="cta-row">
          <button
            type="button"
            class="btn-secondary"
            data-action="jump-screen"
            data-target="${isNight ? "06" : "04"}"
          >
            ${isNight ? "Quiet Qiyam" : "Preview 3 AM Watch"}
          </button>
          <button
            type="button"
            class="btn-ghost"
            data-action="${isNight ? "jump-screen" : "ics-toast"}"
            data-target="05"
          >
            ${isNight ? "My Receipts" : "+ Save .ics"}
          </button>
        </div>
      </div>
    `;

  return `
    <div class="phone-screen screen-globe">
      <header class="app-topbar">
        <div class="brand-lockup">
          <span class="brand-latin">The Final Third</span>
          <span class="brand-arabic" lang="ar" dir="rtl">ثلث</span>
        </div>
        <div class="mode-pills" role="group" aria-label="Time of day switch">
          <button type="button" class="mini-pill ${!isNight ? "is-active" : ""}" data-action="jump-screen" data-target="01">Daytime</button>
          <button type="button" class="mini-pill ${isNight ? "is-active" : ""}" data-action="jump-screen" data-target="02">3 AM</button>
        </div>
      </header>

      ${banner}

      <div class="globe-stage">
        <div class="band-status-pill">
          <span class="live-dot ${isError || isOffline ? "is-paused" : ""}" aria-hidden="true"></span>
          <span class="mono-text">${statusText}</span>
        </div>
        <canvas
          class="globe-canvas"
          tabindex="0"
          data-globe="true"
          data-night="${isNight}"
          data-empty="${isEmpty}"
          data-degraded="${isError || isOffline}"
          aria-label="Interactive 3D celestial globe showing the live Last Third twilight band. Use drag or Left and Right arrow keys to rotate."
        ></canvas>
        <p class="globe-hint">
          ${
            isEmpty
              ? "Drag globe or use Arrow keys · 0 active beacons in band"
              : "Drag globe or use Arrow keys · 418 lights awake across 19 cities"
          }
        </p>
      </div>

      <section class="horizon-sheet">
        ${reticleCorners()}
        ${sheetBody}
      </section>
    </div>
  `;
}

/** Screen 03 — Private Dua Composer + AI Adab Guardian (all sub-states). */
export function renderComposerScreen(state) {
  const st = state.screenState;
  const remaining = Math.max(0, 180 - state.composerText.length);
  const rejectItem =
    SOFT_REJECT_REASONS.find((r) => r.code === state.softRejectCode) ?? SOFT_REJECT_REASONS[3];

  let body = "";
  if (st === "compose" || st === "submitting" || st === "offline" || st === "error") {
    const isSubmitting = st === "submitting";
    const isOffline = st === "offline";
    const isError = st === "error";
    body = `
      ${isOffline ? stateBanner("muted", "Sending requires a connection — your draft stays safely on this device.") : ""}
      ${isError ? stateBanner("guidance", "Region is currently in calm slow-mode (429). Please pause a moment and retry.") : ""}
      <div class="composer-card" ${isSubmitting ? 'aria-busy="true"' : ""}>
        ${reticleCorners()}
        <div class="chip-grid" role="group" aria-label="Dua category">
          ${DUA_CATEGORIES.map(
            (cat) => `
            <button
              type="button"
              class="category-chip interactive-chip ${state.selectedCategory === cat ? "is-selected" : ""}"
              data-action="select-category"
              data-category="${cat}"
              aria-pressed="${state.selectedCategory === cat}"
            >${cat}</button>
          `,
          ).join("")}
        </div>

        <label class="sr-only" for="d2-dua-input">Write your private dua (maximum 180 characters)</label>
        <textarea
          id="d2-dua-input"
          class="dua-textarea"
          maxlength="180"
          rows="4"
          data-action="edit-dua"
          ${isSubmitting ? "disabled" : ""}
        >${state.composerText}</textarea>

        <div class="composer-meta-row">
          <button type="button" class="city-toggle-btn" data-action="toggle-city">
            ◌ ${state.coarseCity}
          </button>
          <span class="mono-text char-count">${remaining} left</span>
        </div>
      </div>

      <p class="privacy-note">Zero accounts · Coarse city only · Auto-expires in 48h</p>

      <div class="thumb-bottom">
        <button
          type="button"
          class="btn-primary"
          data-action="submit-dua"
          ${isSubmitting || isOffline ? "disabled" : ""}
        >
          ${isSubmitting ? "Guardian checking gently…" : isOffline ? "Offline — Draft Saved" : "Send Into the Night"}
        </button>
      </div>
    `;
  } else if (st === "approved") {
    body = `
      <div class="state-card">
        ${reticleCorners()}
        <span class="status-badge badge-qiyam">✓ AI ADAB PASSED · LIVE IN FINAL THIRD</span>
        <h3 class="screen-heading">Your dua is rising over Makkah &amp; Cairo.</h3>
        <p class="screen-copy">Active for 48 hours on the EMEA night shard. Zero personal details were stored.</p>
        <div class="receipt-box">
          <div class="sheet-meta-row">
            <span class="eyebrow-tag">ON-DEVICE PRIVATE RECEIPT</span>
            <button type="button" class="inline-action-btn" data-action="copy-receipt">Copy</button>
          </div>
          <code class="mono-text">thl_emea_9f3c••••8a21</code>
          <span class="receipt-hint">Stored locally (SHA-256 hashed on server). Hard-delete anytime.</span>
        </div>
        <div class="cta-row thumb-bottom">
          <button type="button" class="btn-primary" data-action="jump-screen" data-target="05">View My Receipts</button>
          <button type="button" class="btn-secondary" data-action="jump-screen" data-target="01">Watch Arc</button>
        </div>
      </div>
    `;
  } else if (st === "soft-reject") {
    body = `
      <div class="state-card">
        ${reticleCorners()}
        <span class="status-badge badge-guidance">ADAB GUIDANCE · NOTHING SAVED</span>
        <div class="subreason-row" role="group" aria-label="Soft-rejection reason examples">
          ${SOFT_REJECT_REASONS.map(
            (r) => `
            <button
              type="button"
              class="mini-pill ${state.softRejectCode === r.code ? "is-active" : ""}"
              data-action="set-reject-code"
              data-code="${r.code}"
            >${r.label}</button>
          `,
          ).join("")}
        </div>
        <h3 class="screen-heading">${rejectItem.heading}</h3>
        <p class="screen-copy">${rejectItem.body}</p>
        <div class="guidance-tip">
          <strong>Gentle suggestion:</strong> ${rejectItem.tip}
        </div>
        <button type="button" class="btn-primary thumb-bottom" data-action="set-state" data-state="compose">
          Edit Gently &amp; Retry
        </button>
      </div>
    `;
  } else if (st === "hold") {
    body = `
      <div class="state-card">
        ${reticleCorners()}
        <span class="status-badge">GUARDIAN REVIEW · HELD PRIVATELY</span>
        <h3 class="screen-heading">Held gently for a quick human check.</h3>
        <p class="screen-copy">
          A human guardian is gently checking your dua before it enters the live night watch. Your private receipt is already saved on this device.
        </p>
        <div class="receipt-box">
          <span class="eyebrow-tag">PENDING RECEIPT</span>
          <code class="mono-text">thl_emea_7d20••••4e11</code>
          <span class="receipt-hint">Stored locally (SHA-256 hashed on server). Hard-delete anytime.</span>
        </div>
        <button type="button" class="btn-primary thumb-bottom" data-action="jump-screen" data-target="05">
          View My Receipts
        </button>
      </div>
    `;
  } else {
    body = `
      <div class="state-card">
        ${reticleCorners()}
        <span class="status-badge badge-crisis">CARE SANCTUARY · KEPT PRIVATE</span>
        <h3 class="screen-heading">You do not have to carry tonight alone.</h3>
        <p class="screen-copy">
          Your words were kept completely private and were not posted or stored. Please reach a caring human voice right now:
        </p>
        <div class="helpline-list">
          ${CRISIS_HELPLINES.map(
            (h) => `
            <div class="helpline-row">
              <span>${h.label}</span>
              <strong class="mono-text">${h.value}</strong>
            </div>
          `,
          ).join("")}
        </div>
        <button type="button" class="btn-secondary thumb-bottom" data-action="jump-screen" data-target="06">
          Sit in Quiet Qiyam
        </button>
      </div>
    `;
  }

  return `
    <div class="phone-screen screen-composer">
      <header class="app-topbar">
        <button type="button" class="back-btn" data-action="jump-screen" data-target="01">← Back</button>
        <span class="eyebrow-tag">PRIVATE DUA COMPOSER</span>
        <span class="mono-pill">AI ADAB</span>
      </header>
      <div class="composer-body">${body}</div>
    </div>
  `;
}

/** Screen 04 — Night Watch Single-Card Ameen Deck. */
export function renderDeckScreen(state) {
  const st = state.screenState;
  const dua = SAMPLE_DUAS[state.duaIndex % SAMPLE_DUAS.length];
  const saidAmeen = st === "ripple-sent" || Boolean(state.ameenSent[dua.id]);
  const count = dua.ameens + (saidAmeen ? 1 : 0);

  let mainMarkup = "";
  if (st === "loading") {
    mainMarkup = `
      <article class="dua-card">
        ${reticleCorners()}
        <div class="skeleton-line w-40"></div>
        <div class="skeleton-line w-85 h-lg"></div>
        <div class="skeleton-line w-70"></div>
      </article>
      <div class="deck-actions">
        <button type="button" class="btn-primary" disabled>Loading Night Watch…</button>
      </div>
    `;
  } else if (st === "empty") {
    mainMarkup = `
      <article class="state-card centered-state">
        ${reticleCorners()}
        <span class="status-badge badge-qiyam">ALL CAUGHT UP</span>
        <h3 class="screen-heading">You have prayed through every active card in this watch.</h3>
        <p class="screen-copy">Sit quietly in Qiyam, or return a little later as new cities enter the Last Third.</p>
      </article>
      <div class="deck-actions">
        <button type="button" class="btn-primary" data-action="jump-screen" data-target="06">Sit in Quiet Qiyam</button>
        <button type="button" class="btn-secondary" data-action="set-state" data-state="happy">Refresh Deck</button>
      </div>
    `;
  } else if (st === "error") {
    mainMarkup = `
      <article class="state-card centered-state">
        ${reticleCorners()}
        <span class="status-badge badge-guidance">CONNECTION PAUSED</span>
        <h3 class="screen-heading">Could not load the next dua card.</h3>
        <p class="screen-copy">Your previous Ameens were recorded safely. Try loading again.</p>
      </article>
      <div class="deck-actions">
        <button type="button" class="btn-primary" data-action="set-state" data-state="happy">Try Again</button>
      </div>
    `;
  } else {
    mainMarkup = `
      ${st === "offline" ? stateBanner("muted", "Offline · Showing locally cached night watch batch.") : ""}
      ${st === "dawn" ? stateBanner("qiyam", "Fajr has arrived — may your night prayer and quiet duas be accepted.") : ""}
      <div class="deck-context-bar">
        <span class="mono-text">CARD 0${(state.duaIndex % SAMPLE_DUAS.length) + 1} / 03 · ONE AT A TIME</span>
        <span>Zero feeds</span>
      </div>

      <article class="dua-card">
        ${reticleCorners()}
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
          <button type="button" class="flag-link" data-action="open-flag-modal" data-focus-id="flag-trigger">⚑ Flag</button>
        </div>
        <div class="ameen-whisper ${saidAmeen ? "is-visible" : ""}" aria-live="polite">
          <span>And for you the same</span>
          <span class="arabic-inline" lang="ar" dir="rtl">وَلَكَ بِمِثْلٍ</span>
        </div>
      </article>

      <div class="deck-actions">
        <button type="button" class="btn-primary" data-action="say-ameen" data-dua-id="${dua.id}">
          ${saidAmeen ? "Ameen Sent · Arc Rising ✦" : "Say Ameen"}
        </button>
        <div class="cta-row">
          <button type="button" class="btn-secondary" data-action="next-dua">Next Quiet Dua →</button>
          <button type="button" class="btn-ghost" data-action="jump-screen" data-target="06">Quiet Qiyam</button>
        </div>
      </div>

      ${
        st === "flag-modal"
          ? `
        <div class="modal-backdrop" role="presentation">
          <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="flag-modal-title">
            ${reticleCorners()}
            <h3 id="flag-modal-title" class="screen-heading">Discreet Adab Report</h3>
            <p class="screen-copy">Flagged cards are hidden for you immediately and checked privately by a human guardian.</p>
            <div class="flag-reason-group" role="radiogroup" aria-label="Discreet report reason">
              ${FLAG_REASONS.map(
                (reason) => `
                <button
                  type="button"
                  role="radio"
                  aria-checked="${state.flagReason === reason}"
                  class="btn-ghost flag-reason-btn ${state.flagReason === reason ? "is-selected" : ""}"
                  data-action="select-flag-reason"
                  data-reason="${reason}"
                >${reason}</button>
              `,
              ).join("")}
            </div>
            <div class="cta-stack">
              <button type="button" class="btn-primary" data-action="confirm-flag">Submit Discreet Report</button>
              <button type="button" class="btn-secondary" data-action="close-modal">Cancel</button>
            </div>
          </div>
        </div>
      `
          : ""
      }
    `;
  }

  return `
    <div class="phone-screen screen-dua">
      <header class="app-topbar">
        <button type="button" class="back-btn" data-action="jump-screen" data-target="02">← Globe</button>
        <span class="eyebrow-tag">NIGHT WATCH</span>
        <span class="mono-pill">FAJR · 01:38</span>
      </header>
      ${mainMarkup}
    </div>
  `;
}

export function renderPublicScreen(screenId, state) {
  switch (screenId) {
    case "01":
    case "02":
      return renderGlobeScreen(screenId, state);
    case "03":
      return renderComposerScreen(state);
    case "04":
      return renderDeckScreen(state);
    case "05":
      return renderReceiptsScreen(state, reticleCorners, stateBanner);
    case "06":
      return renderQiyamScreen(state, reticleCorners, stateBanner);
    case "07":
      return renderShareCardScreen(state, reticleCorners, stateBanner);
    default:
      return renderGlobeScreen("01", state);
  }
}
