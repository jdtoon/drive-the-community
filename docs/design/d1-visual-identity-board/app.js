/**
 * Interactive controller for the D1 3-Direction Visual Identity Comparison Board.
 */

import { auditDirectionContrast } from "./contrast.js";
import { DIRECTIONS } from "./directions.js";
import { createCelestialGlobe } from "./globe.js";
import { renderScreen } from "./screens.js";

const SCREENS = [
  { key: "globe", label: "01/02 · 3D Globe" },
  { key: "dua", label: "04 · Dua Card" },
  { key: "composer", label: "03 · Composer & Adab" },
  { key: "qiyam", label: "06 · Quiet Qiyam" },
];

const params = new URLSearchParams(window.location.search);

const state = {
  viewMode: params.get("view") || "compare", // "compare" | "kairouan" | "obsidian" | "astrolabe"
  activeScreen: params.get("screen") || "globe",
  viewport: params.get("vp") || "390", // "390" | "320" | "desktop"
  globeMode: params.get("mode") || "day", // "day" | "night"
  adabState: params.get("adab") || "compose", // "compose" | "approved" | "soft-reject" | "crisis"
  duaIndex: 0,
  ameenMap: {},
  selectedCategory: "Healing",
  composerText:
    "Ya Allah, soften the grief in our home tonight and grant peaceful sleep to everyone carrying unseen heaviness.",
  audioPlaying: false,
  reducedMotion:
    params.get("motion") === "reduced" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  pickedDirection: null,
};

let activeGlobes = [];
let toastTimer = 0;

function showToast(message) {
  const el = document.getElementById("studio-toast");
  if (!el) return;
  el.textContent = message;
  el.classList.add("is-shown");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    el.classList.remove("is-shown");
  }, 2800);
}

function destroyGlobes() {
  for (const instance of activeGlobes) {
    instance.destroy();
  }
  activeGlobes = [];
}

function mountGlobes() {
  destroyGlobes();
  const canvases = document.querySelectorAll("canvas[data-globe-direction]");
  for (const canvas of canvases) {
    const dirId = canvas.getAttribute("data-globe-direction");
    const direction = DIRECTIONS.find((d) => d.id === dirId);
    if (!direction) continue;
    const globe = createCelestialGlobe(canvas, direction, {
      reducedMotion: state.reducedMotion,
      nightMode: state.globeMode === "night",
    });
    activeGlobes.push(globe);
  }
}

function syncControlStates() {
  document.documentElement.setAttribute(
    "data-reduced-motion",
    state.reducedMotion ? "true" : "false",
  );

  for (const btn of document.querySelectorAll("[data-ctrl]")) {
    const ctrl = btn.getAttribute("data-ctrl");
    const val = btn.getAttribute("data-val");
    let isActive = false;
    if (ctrl === "viewMode") isActive = state.viewMode === val;
    if (ctrl === "activeScreen") isActive = state.activeScreen === val;
    if (ctrl === "viewport") isActive = state.viewport === val;
    if (ctrl === "reducedMotion") isActive = String(state.reducedMotion) === val;
    btn.classList.toggle("is-active", isActive);
    btn.setAttribute("aria-pressed", String(isActive));
  }

  const screenGroup = document.getElementById("screen-selector-group");
  if (screenGroup) {
    screenGroup.style.display = state.viewMode === "compare" ? "flex" : "none";
  }
}

function renderComparisonStage() {
  const host = document.getElementById("comparison-stage");
  if (!host) return;

  const vpClass =
    state.viewport === "320" ? "vp-320" : state.viewport === "desktop" ? "vp-desktop" : "vp-390";

  const dirsToRender =
    state.viewMode === "compare" ? DIRECTIONS : DIRECTIONS.filter((d) => d.id === state.viewMode);

  const gridClass = [
    "comparison-grid",
    state.viewport === "desktop" ? "viewport-desktop" : "",
    state.viewMode !== "compare" ? "is-single-direction" : "",
  ]
    .filter(Boolean)
    .join(" ");

  host.innerHTML = `
    <div class="${gridClass}">
      ${dirsToRender
        .map((dir) => {
          const isPicked = state.pickedDirection === dir.id;
          const screensToRender =
            state.viewMode === "compare"
              ? [SCREENS.find((s) => s.key === state.activeScreen) ?? SCREENS[0]]
              : SCREENS;

          return `
            <section class="direction-column" aria-label="${dir.code}: ${dir.name}">
              <div class="direction-header">
                <div>
                  <span class="dir-code">${dir.code}</span>
                  <h2 class="dir-name">${dir.name}</h2>
                  <p class="dir-desc">${dir.subtitle}</p>
                </div>
                <button
                  type="button"
                  class="select-dir-btn ${isPicked ? "is-picked" : ""}"
                  data-action="pick-direction"
                  data-direction-id="${dir.id}"
                >
                  ${isPicked ? "✓ Front-Runner" : "Mark Front-Runner"}
                </button>
              </div>
              <div class="mood-row">
                ${dir.moodTags.map((tag) => `<span class="mood-tag">${tag}</span>`).join("")}
              </div>
              <div class="screens-gallery">
                ${screensToRender
                  .map(
                    (scr) => `
                    <div class="device-frame ${vpClass}">
                      ${renderScreen(scr.key, dir, state)}
                    </div>
                  `,
                  )
                  .join("")}
              </div>
            </section>
          `;
        })
        .join("")}
    </div>
  `;

  mountGlobes();
}

function renderDnaAndTypography() {
  const dnaHost = document.getElementById("dna-section");
  const typoHost = document.getElementById("typography-section");
  const contrastHost = document.getElementById("contrast-section");

  if (dnaHost) {
    dnaHost.innerHTML = `
      <h2 class="section-heading">Colour Swatches, Shape Language &amp; Motion Feel</h2>
      <p class="section-sub">
        Compare exact surface steps, corner geometry, border craft, and click any motion track to feel each direction’s easing curve.
      </p>
      <div class="dna-grid">
        ${DIRECTIONS.map(
          (dir) => `
          <div class="dna-card" data-direction="${dir.id}">
            <div>
              <span class="dir-code">${dir.code}</span>
              <h3 class="dir-name">${dir.name}</h3>
              <p class="dir-desc">${dir.essence}</p>
            </div>
            <div class="swatch-grid">
              ${dir.swatches
                .map(
                  (sw) => `
                <div class="swatch-tile">
                  <div class="swatch-chip" style="background:${sw.hex}"></div>
                  <div class="swatch-info">
                    <strong>${sw.name}</strong>
                    <span>${sw.hex} · ${sw.role}</span>
                  </div>
                </div>
              `,
                )
                .join("")}
            </div>
            <ul class="fontsource-list">
              <li><strong>Shapes:</strong> ${dir.shapes.summary}</li>
              <li><strong>Radii:</strong> Card <code>${dir.shapes.cardRadius}</code> · Button <code>${dir.shapes.buttonRadius}</code> · Chip <code>${dir.shapes.chipRadius}</code></li>
              <li><strong>Surface Craft:</strong> ${dir.shapes.texture}</li>
              <li><strong>Ops Isolation Surface:</strong> <code>${dir.palette.opsSurface}</code></li>
            </ul>
            <div>
              <span class="control-label">Motion: ${dir.motion.name} (${dir.motion.durationMs}ms)</span>
              <div class="motion-track" role="button" tabindex="0" data-action="test-motion" aria-label="Test ${dir.motion.name} easing curve">
                <div class="motion-orb"></div>
              </div>
              <p class="dir-desc" style="margin-top:6px">${dir.motion.feel}</p>
            </div>
          </div>
        `,
        ).join("")}
      </div>
    `;
  }

  if (typoHost) {
    typoHost.innerHTML = `
      <h2 class="section-heading">Bilingual Typography &amp; Arabic–Latin Vertical Rhythm</h2>
      <p class="section-sub">
        Every font below is 100% self-hostable via Fontsource WOFF2 packages (zero runtime CDN dependency when offline in PWA mode).
      </p>
      <div class="dna-grid">
        ${DIRECTIONS.map(
          (dir) => `
          <div class="dna-card" data-direction="${dir.id}">
            <span class="dir-code">${dir.code} · ${dir.name}</span>
            <div class="rhythm-box">
              <p class="rhythm-display">In the quiet third before dawn.</p>
              <p class="rhythm-arabic" lang="ar" dir="rtl">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ · وَلَكَ بِمِثْلٍ</p>
              <p class="rhythm-ui">
                One anonymous dua card at a time. Zero feeds, zero profiles, gentle contrast for tired eyes at 3:12 AM.
              </p>
              <div class="rhythm-mono">02:34 – 04:51 · 31°14'N 30°02'E · 418 LIGHTS</div>
            </div>
            <ul class="fontsource-list">
              <li><strong>Display:</strong> ${dir.typography.display.name} · <code>${dir.typography.display.fontsource}</code></li>
              <li><strong>Arabic Naskh:</strong> ${dir.typography.arabic.name} · <code>${dir.typography.arabic.fontsource}</code></li>
              <li><strong>UI Sans:</strong> ${dir.typography.ui.name} · <code>${dir.typography.ui.fontsource}</code></li>
              <li><strong>Tabular Mono:</strong> ${dir.typography.mono.name} · <code>${dir.typography.mono.fontsource}</code></li>
            </ul>
          </div>
        `,
        ).join("")}
      </div>
    `;
  }

  if (contrastHost) {
    contrastHost.innerHTML = `
      <h2 class="section-heading">Live-Computed WCAG 2.1 AA Contrast Audit</h2>
      <p class="section-sub">
        Computed directly from the exact hex palette tokens above (≥ 4.5:1 required for text, ≥ 3.0:1 for interactive borders).
      </p>
      <div class="dna-grid">
        ${DIRECTIONS.map((dir) => {
          const rows = auditDirectionContrast(dir);
          const allPass = rows.every((r) => r.passAA);
          return `
            <div class="dna-card">
              <div class="direction-header">
                <div>
                  <span class="dir-code">${dir.code}</span>
                  <h3 class="dir-name">${dir.name}</h3>
                </div>
                <span class="${allPass ? "pass-pill" : "fail-pill"}">
                  ${allPass ? "ALL AA PASS" : "CHECK FAIL"}
                </span>
              </div>
              <table class="contrast-table">
                <thead>
                  <tr>
                    <th>Token Pair</th>
                    <th>Sample</th>
                    <th>Ratio</th>
                    <th>WCAG</th>
                  </tr>
                </thead>
                <tbody>
                  ${rows
                    .map(
                      (r) => `
                    <tr>
                      <td>${r.label}</td>
                      <td>
                        <span class="pair-preview" style="color:${r.fg};background:${r.bg}">Aa</span>
                      </td>
                      <td class="mono-text">${r.ratio.toFixed(2)}:1</td>
                      <td>
                        <span class="${r.passAA ? "pass-pill" : "fail-pill"}">
                          ${r.passAAA ? "AAA" : r.passAA ? "AA" : "FAIL"}
                        </span>
                      </td>
                    </tr>
                  `,
                    )
                    .join("")}
                </tbody>
              </table>
            </div>
          `;
        }).join("")}
      </div>
    `;
  }
}

function handleActionClick(event) {
  const ctrlBtn = event.target.closest("[data-ctrl]");
  if (ctrlBtn) {
    const ctrl = ctrlBtn.getAttribute("data-ctrl");
    const val = ctrlBtn.getAttribute("data-val");
    if (ctrl === "viewMode") state.viewMode = val;
    if (ctrl === "activeScreen") state.activeScreen = val;
    if (ctrl === "viewport") state.viewport = val;
    if (ctrl === "reducedMotion") state.reducedMotion = val === "true";
    syncControlStates();
    renderComparisonStage();
    return;
  }

  const actionEl = event.target.closest("[data-action]");
  if (!actionEl) return;
  const action = actionEl.getAttribute("data-action");

  if (action === "set-globe-mode") {
    state.globeMode = actionEl.getAttribute("data-mode") === "night" ? "night" : "day";
    renderComparisonStage();
  } else if (action === "pulse-globe") {
    for (const g of activeGlobes) g.triggerComet();
    showToast("Live comet arc launched across the active Last-Third meridian.");
  } else if (action === "jump-screen") {
    const target = actionEl.getAttribute("data-target");
    if (target) {
      state.activeScreen = target;
      syncControlStates();
      renderComparisonStage();
    }
  } else if (action === "ics-toast") {
    showToast("Tonight’s Last-Third reminder (.ics) — 02:34 to 04:51 local.");
  } else if (action === "say-ameen") {
    const dirId = actionEl.getAttribute("data-direction-id");
    const duaId = actionEl.getAttribute("data-dua-id");
    const key = `${dirId}:${duaId}`;
    state.ameenMap[key] = !state.ameenMap[key];
    renderComparisonStage();
    if (state.ameenMap[key]) {
      for (const g of activeGlobes) g.triggerComet();
      showToast("Ameen sent — “And for you the same · وَلَكَ بِمِثْلٍ”");
    }
  } else if (action === "next-dua") {
    state.duaIndex = (state.duaIndex + 1) % 3;
    renderComparisonStage();
  } else if (action === "flag-notice") {
    showToast("Discreetly queued for Private Ops Adab review — card skipped.");
  } else if (action === "set-adab-state") {
    state.adabState = actionEl.getAttribute("data-adab") || "compose";
    renderComparisonStage();
  } else if (action === "select-category") {
    state.selectedCategory = actionEl.getAttribute("data-category") || "Healing";
    renderComparisonStage();
  } else if (action === "toggle-audio") {
    state.audioPlaying = !state.audioPlaying;
    renderComparisonStage();
  } else if (action === "test-motion") {
    actionEl.classList.toggle("is-shifted");
  } else if (action === "pick-direction") {
    const dirId = actionEl.getAttribute("data-direction-id");
    state.pickedDirection = state.pickedDirection === dirId ? null : dirId;
    const dir = DIRECTIONS.find((d) => d.id === state.pickedDirection);
    renderComparisonStage();
    if (dir) {
      showToast(`Marked ${dir.code} (${dir.name}) as front-runner for D1 sign-off.`);
    }
  }
}

function handleInput(event) {
  const target = event.target;
  if (!(target instanceof HTMLTextAreaElement)) return;
  if (target.getAttribute("data-action") !== "edit-dua") return;
  state.composerText = target.value;
  for (const other of document.querySelectorAll("textarea[data-action='edit-dua']")) {
    if (other !== target) other.value = state.composerText;
  }
  const remaining = Math.max(0, 180 - state.composerText.length);
  for (const counter of document.querySelectorAll(".char-count")) {
    counter.textContent = `${remaining} left`;
  }
}

document.addEventListener("click", handleActionClick);
document.addEventListener("input", handleInput);
document.addEventListener("keydown", (event) => {
  if (
    (event.key === "Enter" || event.key === " ") &&
    event.target instanceof HTMLElement &&
    event.target.getAttribute("data-action") === "test-motion"
  ) {
    event.preventDefault();
    event.target.classList.toggle("is-shifted");
  }
});

syncControlStates();
renderComparisonStage();
renderDnaAndTypography();
