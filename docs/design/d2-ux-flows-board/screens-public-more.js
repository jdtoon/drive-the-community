/**
 * Public PWA screen renderers (05, 06, 07) — My Receipts, Quiet Qiyam, Zero-PII 9:16 Share Card.
 */

import { SAMPLE_RECEIPTS } from "./copy-data.js";

/** Screen 05 — My Private Duas & Receipts. */
export function renderReceiptsScreen(state, reticleCorners, stateBanner) {
  const st = state.screenState;
  const isImport = st === "import-receipt";
  const isExpired = st === "expired";
  const isLive = st === "live-update";

  let content = "";
  if (st === "loading") {
    content = `
      <div class="state-card">
        <div class="skeleton-line w-40"></div>
        <div class="skeleton-line w-85 h-lg"></div>
        <div class="skeleton-line w-70"></div>
      </div>
    `;
  } else if (st === "empty") {
    content = `
      <div class="state-card centered-state">
        ${reticleCorners()}
        <span class="status-badge">ON-DEVICE RECEIPTS</span>
        <h3 class="screen-heading">No active private receipts on this device yet.</h3>
        <p class="screen-copy">Send an anonymous dua or import an existing private receipt token from another device.</p>
        <div class="cta-stack">
          <button type="button" class="btn-primary" data-action="jump-screen" data-target="03">Send a Private Dua</button>
          <button type="button" class="btn-secondary" data-action="set-state" data-state="import-receipt">Import Receipt Token</button>
        </div>
      </div>
    `;
  } else {
    const items = isExpired
      ? [
          {
            ...SAMPLE_RECEIPTS[0],
            expired: true,
            remaining: "Expired (48h)",
          },
        ]
      : SAMPLE_RECEIPTS.map((r, idx) =>
          idx === 0 && isLive
            ? { ...r, ameens: r.ameens + 3, citiesReached: r.citiesReached + 1 }
            : r,
        );

    content = `
      ${st === "offline" ? stateBanner("muted", "Offline · Local receipts visible; live Ameen counts refresh on reconnect.") : ""}
      ${st === "error" ? stateBanner("guidance", "Could not sync latest Ameen tally — showing last confirmed local count.") : ""}
      ${isLive ? stateBanner("qiyam", "+3 quiet Ameens received across Damascus & Kuala Lumpur just now.") : ""}

      <div class="composer-card">
        ${reticleCorners()}
        <label class="eyebrow-tag" for="d2-import-input">IMPORT PRIVATE RECEIPT TOKEN</label>
        <div class="import-row">
          <input
            id="d2-import-input"
            type="text"
            class="text-input mono-text"
            placeholder="thl_emea_..."
            value="${isImport ? "invalid_token" : ""}"
          />
          <button type="button" class="btn-secondary compact-btn" data-action="import-token">Import</button>
        </div>
        ${
          isImport
            ? `<p class="validation-error" role="alert">Receipt tokens begin with thl_emea_, thl_apac_, or thl_americas_.</p>`
            : ""
        }
      </div>

      <div class="receipt-list">
        ${items
          .map(
            (r) => `
          <article class="state-card">
            ${reticleCorners()}
            <div class="sheet-meta-row">
              <span class="category-chip">${r.category}</span>
              <span class="mono-pill ${r.expired ? "is-expired" : ""}">${r.remaining}</span>
            </div>
            <div class="receipt-stats">
              <strong class="mono-text">${r.ameens} quiet Ameens</strong>
              <span>across ${r.citiesReached} cities · ${r.city}</span>
            </div>
            <code class="mono-text receipt-code">${r.token}</code>
            <div class="receipt-action-row">
              <button type="button" class="btn-secondary" data-action="copy-receipt">Copy Token</button>
              <button type="button" class="btn-secondary" data-action="jump-screen" data-target="07">Share Card</button>
              <button
                type="button"
                class="btn-ghost danger-ghost"
                data-action="open-delete-modal"
                data-focus-id="del-trigger-${r.id}"
              >
                ${r.expired ? "Remove Expired" : "Delete Now"}
              </button>
            </div>
          </article>
        `,
          )
          .join("")}
      </div>

      ${
        st === "delete-confirm"
          ? `
        <div class="modal-backdrop" role="presentation">
          <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="del-modal-title">
            ${reticleCorners()}
            <h3 id="del-modal-title" class="screen-heading">Remove this dua permanently?</h3>
            <p class="screen-copy">It will be erased immediately from the active night shard and removed from this device.</p>
            <div class="cta-stack">
              <button type="button" class="btn-primary" data-action="confirm-delete">Delete Permanently</button>
              <button type="button" class="btn-secondary" data-action="close-modal">Keep Dua</button>
            </div>
          </div>
        </div>
      `
          : ""
      }
    `;
  }

  return `
    <div class="phone-screen screen-receipts">
      <header class="app-topbar">
        <button type="button" class="back-btn" data-action="jump-screen" data-target="02">← Globe</button>
        <span class="eyebrow-tag">MY RECEIPTS</span>
        <span class="mono-pill">ON-DEVICE</span>
      </header>
      ${content}
    </div>
  `;
}

/** Screen 06 — Quiet Qiyam Companion. */
export function renderQiyamScreen(state, reticleCorners, stateBanner) {
  const st = state.screenState;
  const isProphetic = st === "prophetic";
  const isPlaying = st === "audio-playing";
  const isAudioLoading = st === "audio-loading";
  const isAudioError = st === "audio-error";
  const isOffline = st === "offline";
  const isDawn = st === "dawn";
  const omitLaunchGood = st === "error" || isOffline;

  let audioLabel = "▶ Listen";
  if (isPlaying) audioLabel = "❚❚ Pause · 0:18";
  if (isAudioLoading) audioLabel = "Loading audio…";
  if (isAudioError || isOffline) audioLabel = "Silent Reading";

  return `
    <div class="phone-screen screen-qiyam">
      <header class="app-topbar">
        <button type="button" class="back-btn" data-action="jump-screen" data-target="02">← Globe</button>
        <span class="eyebrow-tag">QUIET QIYAM</span>
        <span class="mono-pill qiyam-pill">${isOffline ? "OFFLINE READY" : "OLED NIGHT"}</span>
      </header>

      ${isOffline ? stateBanner("qiyam", "Offline ready — 10 Quran passages & Prophetic duas available without signal.") : ""}
      ${isAudioError ? stateBanner("guidance", "Reciter audio unavailable right now — continue in quiet reading.") : ""}
      ${isDawn ? stateBanner("qiyam", "Fajr has arrived — may your night prayer and quiet duas be accepted.") : ""}

      <div class="fajr-arc-panel">
        <svg class="fajr-arc-svg" viewBox="0 0 220 96" role="img" aria-label="Fajr progress arc">
          <path class="arc-track" d="M 22 84 A 88 88 0 0 1 198 84" fill="none" stroke-width="3" stroke-linecap="round" />
          <path class="arc-progress" d="M 22 84 A 88 88 0 0 1 ${isDawn ? "198 84" : "154 20"}" fill="none" stroke-width="3.5" stroke-linecap="round" />
          <circle class="arc-sun-dot" cx="${isDawn ? "198" : "154"}" cy="${isDawn ? "84" : "20"}" r="4.5" />
        </svg>
        <div class="fajr-readout">
          <span class="fajr-time mono-text">${isDawn ? "00:00" : "01:38"}</span>
          <span class="fajr-label">${isDawn ? "FAJR ARRIVED · 04:51" : "UNTIL FAJR · 04:51"}</span>
        </div>
      </div>

      <div class="tab-bar" role="tablist" aria-label="Quiet Qiyam reading tabs">
        <button
          type="button"
          role="tab"
          aria-selected="${!isProphetic}"
          class="tab-btn ${!isProphetic ? "is-active" : ""}"
          data-action="set-state"
          data-state="happy"
        >Quran Passages</button>
        <button
          type="button"
          role="tab"
          aria-selected="${isProphetic}"
          class="tab-btn ${isProphetic ? "is-active" : ""}"
          data-action="set-state"
          data-state="prophetic"
        >Prophetic Duas</button>
      </div>

      <article class="verse-card">
        ${reticleCorners()}
        <div class="verse-header">
          <span class="eyebrow-tag">${isProphetic ? "SAHIH AL-BUKHARI · TAHAJJUD" : "SURAH AL-MUZZAMMIL · 73:2–3"}</span>
          ${
            isProphetic
              ? `<span class="mono-pill">AUTHENTIC</span>`
              : `<button type="button" class="audio-btn" data-action="toggle-qiyam-audio">${audioLabel}</button>`
          }
        </div>
        <p class="quran-arabic" lang="ar" dir="rtl">
          ${
            isProphetic
              ? "اللَّهُمَّ لَكَ الْحَمْدُ أَنْتَ نُورُ السَّمَاوَاتِ وَالْأَرْضِ وَمَنْ فِيهِنَّ"
              : "قُمِ اللَّيْلَ إِلَّا قَلِيلًا ۝ نِّصْفَهُ أَوِ انقُصْ مِنْهُ قَلِيلًا"
          }
        </p>
        <p class="quran-translation">
          ${
            isProphetic
              ? "“O Allah, to You belongs all praise; You are the Light of the heavens and the earth and all who are within them.”"
              : "“Stand in prayer by night, except a little — half of it, or subtract from it a little.”"
          }
        </p>
        <div class="verse-meta">
          <span>${isProphetic ? "Offline Bundled Corpus (10 Duas)" : "Quran Foundation · Read-Only · Offline Cached"}</span>
        </div>
      </article>

      ${
        omitLaunchGood
          ? ""
          : `
        <aside class="charity-whisper">
          <div>
            <span class="charity-title">Seal the night with hidden charity</span>
            <span class="charity-sub">Optional · LaunchGood Emergency Relief</span>
          </div>
          <span class="charity-arrow" aria-hidden="true">↗</span>
        </aside>
      `
      }
    </div>
  `;
}

/** Screen 07 — Zero-PII 9:16 Shareable Night Card. */
export function renderShareCardScreen(state, reticleCorners, stateBanner) {
  const st = state.screenState;
  const isLoading = st === "loading";
  const isEmpty = st === "empty";
  const isError = st === "error";
  const isOffline = st === "offline";
  const isShare = st === "share";
  const isPng = st === "png-download";

  return `
    <div class="phone-screen screen-share">
      <header class="app-topbar">
        <button type="button" class="back-btn" data-action="jump-screen" data-target="05">← Receipts</button>
        <span class="eyebrow-tag">SHARE NIGHT CARD</span>
        <span class="mono-pill">ZERO PII</span>
      </header>

      ${isOffline ? stateBanner("qiyam", "100% offline-capable — rendered directly on your device.") : ""}
      ${isError ? stateBanner("guidance", "Share sheet was cancelled — download PNG directly below.") : ""}
      ${isPng ? stateBanner("qiyam", "9:16 Night Card PNG saved cleanly (zero dua text included).") : ""}
      ${isShare ? stateBanner("qiyam", "Web Share sheet opened with Zero-PII PNG milestone card.") : ""}

      <div class="share-stage">
        ${
          isLoading
            ? `<div class="share-skeleton"><span>Rendering 9:16 astrolabe PNG…</span></div>`
            : `<canvas class="share-canvas" data-share-card="true" data-empty="${isEmpty}" aria-label="Zero-PII 9:16 shareable night milestone card"></canvas>`
        }
      </div>

      <div class="state-card compact-card">
        ${reticleCorners()}
        <span class="eyebrow-tag">ZERO DUA TEXT · ZERO IDENTITY · BUILT ON-DEVICE</span>
        <div class="cta-row">
          <button type="button" class="btn-primary" data-action="set-state" data-state="share" ${isLoading ? "disabled" : ""}>
            Share Card
          </button>
          <button type="button" class="btn-secondary" data-action="set-state" data-state="png-download" ${isLoading ? "disabled" : ""}>
            Download PNG
          </button>
        </div>
      </div>
    </div>
  `;
}
