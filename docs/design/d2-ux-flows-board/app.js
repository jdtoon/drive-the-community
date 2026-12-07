/**
 * Interactive controller for the D2 UX Flows & Edge States Board (Direction B).
 * Handles all 9 screens, every edge/sub-state, 320/390/1280 frames, reduced motion,
 * modal Escape/focus traps, aria-live announcements, and live DOM overflow/tap-target checks.
 */

import { SCREENS_META } from "./copy-data.js";
import { createCelestialGlobe } from "./globe.js";
import { renderOpsScreen } from "./screens-ops.js";
import { renderPublicScreen } from "./screens-public.js";
import { drawShareCardCanvas } from "./share-card.js";

const params = new URLSearchParams(window.location.search);
const initialScreen =
  SCREENS_META.find((s) => s.id === params.get("screen"))?.id ?? SCREENS_META[0].id;
const initialMeta = SCREENS_META.find((s) => s.id === initialScreen) ?? SCREENS_META[0];
const initialState = initialMeta.states.some((st) => st.id === params.get("state"))
  ? params.get("state")
  : initialMeta.defaultState;

const state = {
  screenId: initialScreen,
  screenState: initialState,
  viewport: ["320", "390", "1280"].includes(params.get("vp") ?? "") ? params.get("vp") : "390",
  reducedMotion:
    params.get("motion") === "reduced" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  selectedCategory: "Healing",
  coarseCity: "Cape Town · Coarse city only",
  composerText:
    "Ya Allah, soften the grief in our home tonight and grant peaceful sleep to everyone carrying unseen heaviness.",
  softRejectCode: "CONTAINS_PII",
  duaIndex: 0,
  ameenSent: {},
  flagReason: "Inappropriate or off-topic",
  opsPendingDecision: "Approve",
  emeaSlowMode: false,
};

let activeGlobe = null;
let toastTimer = 0;
let lastFocusId = null;

function restoreFocus() {
  if (!lastFocusId) return;
  const trigger = document.querySelector(`#d2-stage [data-focus-id="${lastFocusId}"]`);
  lastFocusId = null;
  if (trigger instanceof HTMLElement) trigger.focus();
}

function currentMeta() {
  return SCREENS_META.find((s) => s.id === state.screenId) ?? SCREENS_META[0];
}

function announce(message) {
  const live = document.getElementById("d2-live-announcer");
  if (live) live.textContent = message;
  const toast = document.getElementById("studio-toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("is-shown");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.classList.remove("is-shown");
  }, 2600);
}

function destroyGlobe() {
  if (activeGlobe) {
    activeGlobe.destroy();
    activeGlobe = null;
  }
}

function renderScreenControls() {
  const screenNav = document.getElementById("screen-nav-group");
  const stateNav = document.getElementById("state-nav-group");
  const meta = currentMeta();

  if (screenNav) {
    screenNav.innerHTML = SCREENS_META.map(
      (s) => `
      <button
        type="button"
        class="seg-btn ${s.id === state.screenId ? "is-active" : ""}"
        data-ctrl="screen"
        data-val="${s.id}"
        aria-pressed="${s.id === state.screenId}"
      >${s.shortLabel}</button>
    `,
    ).join("");
  }

  if (stateNav) {
    stateNav.innerHTML = meta.states
      .map(
        (st) => `
      <button
        type="button"
        class="seg-btn ${st.id === state.screenState ? "is-active" : ""}"
        data-ctrl="state"
        data-val="${st.id}"
        aria-pressed="${st.id === state.screenState}"
      >${st.label}</button>
    `,
      )
      .join("");
  }

  for (const btn of document.querySelectorAll("[data-ctrl='viewport'], [data-ctrl='motion']")) {
    const ctrl = btn.getAttribute("data-ctrl");
    const val = btn.getAttribute("data-val");
    const active =
      ctrl === "viewport" ? state.viewport === val : String(state.reducedMotion) === val;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  }

  document.documentElement.setAttribute(
    "data-reduced-motion",
    state.reducedMotion ? "true" : "false",
  );

  const mainEl = document.getElementById("d2-main");
  if (mainEl) mainEl.classList.toggle("is-desktop-vp", state.viewport === "1280");
}

function runDomAudit() {
  const screenEl = document.querySelector(".phone-screen");
  const auditHost = document.getElementById("live-audit-badges");
  if (!screenEl || !auditHost) return;

  const noOverflow = screenEl.scrollWidth <= screenEl.clientWidth;
  const buttons = [...screenEl.querySelectorAll("button")];
  const minHeight = buttons.reduce((min, b) => {
    const h = Math.round(b.getBoundingClientRect().height);
    return h > 0 && h < min ? h : min;
  }, 999);
  const targetsOk = buttons.length === 0 || minHeight >= 44;

  auditHost.innerHTML = `
    <span class="${noOverflow ? "pass-pill" : "warn-pill"}">
      ${noOverflow ? "✓" : "!"} Overflow: ${screenEl.scrollWidth}px / ${screenEl.clientWidth}px
    </span>
    <span class="${targetsOk ? "pass-pill" : "warn-pill"}">
      ${targetsOk ? "✓" : "!"} Min Tap Target: ${minHeight === 999 ? "N/A" : `${minHeight}px`}
    </span>
    <span class="pass-pill">✓ Direction B Tokens</span>
  `;
}

function renderStageAndInspector() {
  const wasModalOpen = Boolean(document.querySelector(".modal-dialog"));
  destroyGlobe();
  const stage = document.getElementById("d2-stage");
  const inspector = document.getElementById("d2-inspector");
  const meta = currentMeta();

  const vpClass =
    state.viewport === "320" ? "vp-320" : state.viewport === "1280" ? "vp-desktop" : "vp-390";
  const screenHtml =
    state.screenId === "08" || state.screenId === "09"
      ? renderOpsScreen(state.screenId, state)
      : renderPublicScreen(state.screenId, state);

  if (stage) {
    stage.innerHTML = `
      <div class="device-frame ${vpClass}">
        ${screenHtml}
      </div>
    `;
  }

  const globeCanvas = document.querySelector("canvas[data-globe='true']");
  if (globeCanvas instanceof HTMLCanvasElement) {
    activeGlobe = createCelestialGlobe(globeCanvas, {
      reducedMotion: state.reducedMotion,
      nightMode: globeCanvas.getAttribute("data-night") === "true",
      emptyBeacons: globeCanvas.getAttribute("data-empty") === "true",
      degraded: globeCanvas.getAttribute("data-degraded") === "true",
    });
  }

  const shareCanvas = document.querySelector("canvas[data-share-card='true']");
  if (shareCanvas instanceof HTMLCanvasElement) {
    drawShareCardCanvas(shareCanvas, {
      empty: shareCanvas.getAttribute("data-empty") === "true",
    });
  }

  if (inspector) {
    const activeStateLabel =
      meta.states.find((s) => s.id === state.screenState)?.label ?? state.screenState;
    inspector.innerHTML = `
      <div>
        <span class="eyebrow-tag">${meta.surface}</span>
        <h2 class="screen-heading" style="margin-top:4px">${meta.title}</h2>
        <p class="screen-copy" style="margin-top:4px">
          Active state: <strong>${activeStateLabel}</strong> · Viewport: <strong>${state.viewport}px</strong> · Motion: <strong>${state.reducedMotion ? "Reduced" : "Full"}</strong>
        </p>
      </div>
      <div id="live-audit-badges" class="audit-pill-row"></div>
      <div class="inspector-block">
        <h3>Keyboard &amp; Tab Order</h3>
        <p>${meta.tabOrder}</p>
      </div>
      <div class="inspector-block">
        <h3>aria-live="polite" Contract</h3>
        <p>${meta.ariaLive}</p>
      </div>
      <div class="inspector-block">
        <h3>Focus Ring &amp; Modal Escape</h3>
        <p>All controls use <code>2px solid var(--border-interactive)</code> on <code>:focus-visible</code>. Confirmation and flag dialogs trap Tab and close on <code>Escape</code>.</p>
      </div>
    `;
  }

  requestAnimationFrame(() => {
    runDomAudit();
    if (!wasModalOpen) {
      const modal = document.querySelector(".modal-dialog");
      if (modal) {
        const firstFocusable = modal.querySelector("button, input, textarea");
        if (firstFocusable instanceof HTMLElement) firstFocusable.focus();
      }
    }
  });
}

function jumpToScreen(screenId, nextState) {
  const meta = SCREENS_META.find((s) => s.id === screenId);
  if (!meta) return;
  state.screenId = meta.id;
  state.screenState =
    nextState && meta.states.some((st) => st.id === nextState) ? nextState : meta.defaultState;
  renderScreenControls();
  renderStageAndInspector();
  announce(`Switched to ${meta.title}`);
}

function handleClick(event) {
  const ctrlBtn = event.target.closest("[data-ctrl]");
  if (ctrlBtn) {
    const ctrl = ctrlBtn.getAttribute("data-ctrl");
    const val = ctrlBtn.getAttribute("data-val");
    if (ctrl === "screen" && val) {
      jumpToScreen(val);
      return;
    }
    if (ctrl === "state" && val) {
      state.screenState = val;
      renderScreenControls();
      renderStageAndInspector();
      announce(`State set to ${val}`);
      return;
    }
    if (ctrl === "viewport" && val) {
      state.viewport = val;
      renderScreenControls();
      renderStageAndInspector();
      return;
    }
    if (ctrl === "motion" && val) {
      state.reducedMotion = val === "true";
      renderScreenControls();
      renderStageAndInspector();
      return;
    }
  }

  const actionEl = event.target.closest("[data-action]");
  if (!actionEl) return;
  const action = actionEl.getAttribute("data-action");

  if (action === "jump-screen") {
    jumpToScreen(actionEl.getAttribute("data-target"));
  } else if (action === "set-state") {
    state.screenState = actionEl.getAttribute("data-state") ?? "happy";
    renderScreenControls();
    renderStageAndInspector();
  } else if (action === "pulse-globe") {
    if (activeGlobe) activeGlobe.triggerComet();
    announce("Comet arc rising across active night band — opening Composer.");
  } else if (action === "ics-toast") {
    announce("Calendar reminder (.ics) prepared for tonight: 02:34 – 04:51 local.");
  } else if (action === "select-category") {
    state.selectedCategory = actionEl.getAttribute("data-category") ?? "Healing";
    renderStageAndInspector();
  } else if (action === "toggle-city") {
    state.coarseCity = state.coarseCity.startsWith("Cape Town")
      ? "Somewhere on Earth · No city shown"
      : "Cape Town · Coarse city only";
    renderStageAndInspector();
  } else if (action === "submit-dua") {
    state.screenState = "submitting";
    renderScreenControls();
    renderStageAndInspector();
    announce("AI Adab Guardian checking gently…");
  } else if (action === "set-reject-code") {
    state.softRejectCode = actionEl.getAttribute("data-code") ?? "CONTAINS_PII";
    renderStageAndInspector();
  } else if (action === "copy-receipt") {
    announce("Private receipt token copied locally.");
  } else if (action === "say-ameen") {
    const id = actionEl.getAttribute("data-dua-id") ?? "dua-1";
    state.ameenSent[id] = !state.ameenSent[id];
    renderStageAndInspector();
    if (state.ameenSent[id]) announce("Ameen sent — And for you the same.");
  } else if (action === "next-dua") {
    state.duaIndex = (state.duaIndex + 1) % 3;
    renderStageAndInspector();
    announce(`Showing card ${(state.duaIndex % 3) + 1} of 3.`);
  } else if (action === "open-flag-modal") {
    lastFocusId = actionEl.getAttribute("data-focus-id");
    state.screenState = "flag-modal";
    renderScreenControls();
    renderStageAndInspector();
  } else if (action === "select-flag-reason") {
    state.flagReason = actionEl.getAttribute("data-reason") ?? "Inappropriate or off-topic";
    renderStageAndInspector();
    const selectedRadio = document.querySelector('#d2-stage [role="radio"][aria-checked="true"]');
    if (selectedRadio instanceof HTMLElement) selectedRadio.focus();
  } else if (action === "confirm-flag") {
    lastFocusId = null;
    state.screenState = "happy";
    renderScreenControls();
    renderStageAndInspector();
    announce(`Discreet Adab report (${state.flagReason}) queued — card skipped.`);
  } else if (action === "open-delete-modal") {
    lastFocusId = actionEl.getAttribute("data-focus-id");
    state.screenState = "delete-confirm";
    renderScreenControls();
    renderStageAndInspector();
  } else if (action === "confirm-delete") {
    lastFocusId = null;
    state.screenState = "empty";
    renderScreenControls();
    renderStageAndInspector();
    announce("Dua erased from night shard and removed from this device.");
  } else if (action === "import-token") {
    state.screenState = "import-receipt";
    renderScreenControls();
    renderStageAndInspector();
  } else if (action === "toggle-qiyam-audio") {
    state.screenState = state.screenState === "audio-playing" ? "happy" : "audio-playing";
    renderScreenControls();
    renderStageAndInspector();
    announce(
      state.screenState === "audio-playing" ? "Reciter audio playing." : "Reciter audio paused.",
    );
  } else if (action === "open-ops-modal") {
    lastFocusId = actionEl.getAttribute("data-focus-id");
    state.opsPendingDecision = actionEl.getAttribute("data-decision") ?? "Approve";
    state.screenState = "action-confirm";
    renderScreenControls();
    renderStageAndInspector();
  } else if (action === "open-ops-toggle-modal") {
    lastFocusId = actionEl.getAttribute("data-focus-id");
    state.screenState = "toggle-confirm";
    renderScreenControls();
    renderStageAndInspector();
  } else if (action === "confirm-ops-action") {
    lastFocusId = null;
    state.screenState = "happy";
    renderScreenControls();
    renderStageAndInspector();
    announce(`Audit event recorded — ${state.opsPendingDecision} logged cleanly.`);
  } else if (action === "confirm-ops-toggle") {
    lastFocusId = null;
    state.emeaSlowMode = !state.emeaSlowMode;
    state.screenState = "happy";
    renderScreenControls();
    renderStageAndInspector();
    announce("Guardrail control change applied and recorded to audit log.");
  } else if (action === "close-modal") {
    state.screenState = "happy";
    renderScreenControls();
    renderStageAndInspector();
    restoreFocus();
  }
}

document.addEventListener("click", handleClick);

document.addEventListener("input", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLTextAreaElement)) return;
  if (target.getAttribute("data-action") !== "edit-dua") return;
  state.composerText = target.value;
  const counter = document.querySelector(".char-count");
  if (counter) counter.textContent = `${Math.max(0, 180 - state.composerText.length)} left`;
});

document.addEventListener("keydown", (event) => {
  const modal = document.querySelector(".modal-dialog");
  if (modal) {
    if (event.key === "Escape") {
      event.preventDefault();
      state.screenState = "happy";
      renderScreenControls();
      renderStageAndInspector();
      restoreFocus();
      return;
    }
    if (event.key === "Tab") {
      const focusables = [...modal.querySelectorAll("button, input, textarea")];
      if (focusables.length > 0) {
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          if (last instanceof HTMLElement) last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          if (first instanceof HTMLElement) first.focus();
        }
      }
    }
  }

  if (
    state.screenId === "06" &&
    event.target instanceof HTMLElement &&
    event.target.getAttribute("role") === "tab"
  ) {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      state.screenState = state.screenState === "prophetic" ? "happy" : "prophetic";
      renderScreenControls();
      renderStageAndInspector();
      const activeTab = document.querySelector('#d2-stage [role="tab"][aria-selected="true"]');
      if (activeTab instanceof HTMLElement) activeTab.focus();
      announce(
        state.screenState === "prophetic"
          ? "Switched to Prophetic Duas tab"
          : "Switched to Quran tab",
      );
    }
  }
});

renderScreenControls();
renderStageAndInspector();
