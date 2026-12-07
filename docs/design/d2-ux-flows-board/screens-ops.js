/**
 * Private Moderator Ops PWA screen renderers (08 Adab Review Inbox, 09 Telemetry & Audit Trail).
 * Uses unmistakable --ops-surface (#22162B) header tint, Cache-Control: no-store badge,
 * Cloudflare Access 401/403 gate, 1280px two-column layout, and strict offline blocking.
 */

import { OPS_AUDIT_ROWS, OPS_QUEUE } from "./copy-data.js";
import { reticleCorners } from "./screens-public.js";

function opsHeader(title) {
  return `
    <header class="ops-topbar">
      <div class="ops-title-group">
        <span class="eyebrow-tag">${title}</span>
        <span class="ops-cache-badge mono-text">Cache-Control: no-store</span>
      </div>
      <span class="mono-pill">ACCESS JWT</span>
    </header>
  `;
}

function opsBlockedNotice(isAccessDenied) {
  return `
    <div class="ops-body ops-body-full">
      <div class="state-card centered-state">
        ${reticleCorners()}
        <span class="status-badge badge-crisis">
          ${isAccessDenied ? "CLOUDFLARE ACCESS · 401 / 403" : "OFFLINE BLOCKED · ZERO CACHE"}
        </span>
        <h3 class="screen-heading">
          ${isAccessDenied ? "Cloudflare Access verification required." : "Ops PWA cannot run offline."}
        </h3>
        <p class="screen-copy">
          ${
            isAccessDenied
              ? "ops-gateway validates Cloudflare Access JWT (aud + iss) server-side. Unauthenticated requests receive 401/403 with zero queue data."
              : "Sensitive moderation queues and audit controls are never cached to disk (Cache-Control: no-store). Reconnect to continue."
          }
        </p>
        <button type="button" class="btn-secondary" data-action="set-state" data-state="happy">
          ${isAccessDenied ? "Simulate Valid Access Session" : "Reconnect & Retry"}
        </button>
      </div>
    </div>
  `;
}

/** Screen 08 — Private Ops: Adab Review Inbox. */
export function renderOpsInboxScreen(state) {
  const st = state.screenState;
  let body = "";

  if (st === "access-denied" || st === "offline") {
    body = opsBlockedNotice(st === "access-denied");
  } else if (st === "loading") {
    body = `
      <div class="ops-body ops-body-full">
        <div class="state-card">
          <div class="skeleton-line w-40"></div>
          <div class="skeleton-line w-85 h-lg"></div>
          <div class="skeleton-line w-70"></div>
        </div>
      </div>
    `;
  } else if (st === "empty") {
    body = `
      <div class="ops-body ops-body-full">
        <div class="state-card centered-state">
          ${reticleCorners()}
          <span class="status-badge badge-qiyam">INBOX CLEAR</span>
          <h3 class="screen-heading">Adab review inbox is clear.</h3>
          <p class="screen-copy">No borderline AI holds or user reports awaiting moderator review right now.</p>
        </div>
      </div>
    `;
  } else if (st === "error") {
    body = `
      <div class="ops-body ops-body-full">
        <div class="state-card centered-state">
          ${reticleCorners()}
          <span class="status-badge badge-guidance">OPS API ERROR</span>
          <h3 class="screen-heading">Could not reach ops-gateway.</h3>
          <p class="screen-copy">No partial moderation state was cached locally. Retry request.</p>
          <button type="button" class="btn-primary" data-action="set-state" data-state="happy">Retry</button>
        </div>
      </div>
    `;
  } else {
    body = `
      <aside class="ops-sidebar" aria-label="Queue filters and summary">
        <div class="state-card">
          ${reticleCorners()}
          <div class="ops-filter-bar">
            <span class="mono-pill">SHARD: ALL (2 PENDING)</span>
            <span class="eyebrow-tag">HUMAN GUARDIAN</span>
          </div>
          <p class="screen-copy">
            Every Approve, Remove, or Crisis Hold writes an immutable SHA-256 audit row with a mandatory reason note.
          </p>
        </div>
      </aside>
      <section class="ops-workspace" aria-label="Flagged review queue">
        <div class="receipt-list">
          ${OPS_QUEUE.map(
            (item) => `
            <article class="state-card">
              ${reticleCorners()}
              <div class="sheet-meta-row">
                <span class="category-chip">${item.shard}</span>
                <span class="mono-text dua-origin">${item.source} · ${item.ago}</span>
              </div>
              <p class="screen-copy">${item.excerpt}</p>
              <div class="ops-action-row">
                <button
                  type="button"
                  class="btn-secondary ops-btn"
                  data-action="open-ops-modal"
                  data-decision="Approve"
                  data-focus-id="ops-mod-${item.id}-Approve"
                >Approve</button>
                <button
                  type="button"
                  class="btn-ghost ops-btn"
                  data-action="open-ops-modal"
                  data-decision="Remove"
                  data-focus-id="ops-mod-${item.id}-Remove"
                >Remove</button>
                <button
                  type="button"
                  class="btn-ghost ops-btn danger-ghost"
                  data-action="open-ops-modal"
                  data-decision="Crisis Hold"
                  data-focus-id="ops-mod-${item.id}-Crisis"
                >Crisis Hold</button>
              </div>
            </article>
          `,
          ).join("")}
        </div>
      </section>

      ${
        st === "action-confirm"
          ? `
        <div class="modal-backdrop" role="presentation">
          <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="ops-mod-title">
            ${reticleCorners()}
            <h3 id="ops-mod-title" class="screen-heading">Confirm: ${state.opsPendingDecision}</h3>
            <p class="screen-copy">Mandatory audit reason note is appended immutably (SHA-256 fingerprint only).</p>
            <label class="eyebrow-tag" for="ops-reason-input">MANDATORY REASON NOTE</label>
            <input id="ops-reason-input" type="text" class="text-input" value="Sincere family dua — verified adab" />
            <div class="cta-stack">
              <button type="button" class="btn-primary" data-action="confirm-ops-action">Record Decision</button>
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
    <div class="phone-screen screen-ops">
      ${opsHeader("OPS · ADAB REVIEW INBOX")}
      ${body}
    </div>
  `;
}

/** Screen 09 — Private Ops: Guardrail Telemetry, Controls & Immutable Audit Trail. */
export function renderOpsTelemetryScreen(state) {
  const st = state.screenState;
  const isJudge = st === "judge-readonly";
  let body = "";

  if (st === "offline") {
    body = opsBlockedNotice(false);
  } else if (st === "loading") {
    body = `
      <div class="ops-body ops-body-full">
        <div class="state-card">
          <div class="skeleton-line w-40"></div>
          <div class="skeleton-line w-85 h-lg"></div>
        </div>
      </div>
    `;
  } else if (st === "error") {
    body = `
      <div class="ops-body ops-body-full">
        <div class="state-card centered-state">
          ${reticleCorners()}
          <span class="status-badge badge-guidance">TELEMETRY UNAVAILABLE</span>
          <h3 class="screen-heading">Unable to load shard guardrail telemetry.</h3>
          <button type="button" class="btn-primary" data-action="set-state" data-state="happy">Retry</button>
        </div>
      </div>
    `;
  } else {
    body = `
      ${
        isJudge
          ? `<div class="edge-banner edge-qiyam ops-body-full" role="status">READ-ONLY JUDGE AUDIT SHOWCASE · Write controls disabled</div>`
          : ""
      }
      <aside class="ops-sidebar" aria-label="24-hour telemetry and shard controls">
        <div class="telemetry-grid">
          <div class="metric-tile">
            <span class="eyebrow-tag">APPROVED 24H</span>
            <strong class="mono-text">1,284</strong>
          </div>
          <div class="metric-tile">
            <span class="eyebrow-tag">SOFT-REJECT</span>
            <strong class="mono-text">41</strong>
          </div>
          <div class="metric-tile">
            <span class="eyebrow-tag">HELD REVIEW</span>
            <strong class="mono-text">6</strong>
          </div>
          <div class="metric-tile">
            <span class="eyebrow-tag">CRISIS PRIV</span>
            <strong class="mono-text">3</strong>
          </div>
        </div>

        ${
          isJudge
            ? ""
            : `
          <div class="state-card">
            ${reticleCorners()}
            <span class="eyebrow-tag">REGIONAL SHARD CONTROLS</span>
            <div class="ops-control-row">
              <span>EMEA Slow-Mode (30s)</span>
              <button
                type="button"
                class="btn-secondary compact-btn"
                data-action="open-ops-toggle-modal"
                data-focus-id="ops-toggle-emea"
              >
                ${state.emeaSlowMode ? "Enabled" : "Toggle"}
              </button>
            </div>
            <div class="ops-control-row">
              <span>APAC Emergency Pause</span>
              <button
                type="button"
                class="btn-ghost compact-btn danger-ghost"
                data-action="open-ops-toggle-modal"
                data-focus-id="ops-toggle-apac"
              >
                Pause Shard
              </button>
            </div>
          </div>
        `
        }
      </aside>

      <section class="ops-workspace" aria-label="Immutable guardrail audit log">
        <div class="state-card">
          ${reticleCorners()}
          <span class="eyebrow-tag">IMMUTABLE AUDIT LOG (ZERO PLAINTEXT)</span>
          ${
            st === "empty"
              ? `<p class="screen-copy">No guardrail events recorded in this 24-hour window.</p>`
              : `
            <div class="audit-list">
              ${OPS_AUDIT_ROWS.map(
                (row) => `
                <div class="audit-row">
                  <div class="sheet-meta-row">
                    <strong class="mono-text">${row.decision}</strong>
                    <span class="mono-text dua-origin">${row.shard} · ${row.time}</span>
                  </div>
                  <span class="mono-text audit-sub">${row.reason} · ${row.actor} · ${row.hash}</span>
                </div>
              `,
              ).join("")}
            </div>
          `
          }
        </div>
      </section>

      ${
        st === "toggle-confirm"
          ? `
        <div class="modal-backdrop" role="presentation">
          <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="ops-toggle-title">
            ${reticleCorners()}
            <h3 id="ops-toggle-title" class="screen-heading">Confirm Shard Guardrail Change</h3>
            <p class="screen-copy">Toggling Slow-Mode writes an immutable entry to directory-audit-db.</p>
            <label class="eyebrow-tag" for="ops-toggle-reason">AUDIT REASON</label>
            <input id="ops-toggle-reason" type="text" class="text-input" value="High spam burst mitigated cleanly" />
            <div class="cta-stack">
              <button type="button" class="btn-primary" data-action="confirm-ops-toggle">Apply &amp; Log</button>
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
    <div class="phone-screen screen-ops">
      ${opsHeader("OPS · TELEMETRY & AUDIT TRAIL")}
      ${body}
    </div>
  `;
}

export function renderOpsScreen(screenId, state) {
  return screenId === "08" ? renderOpsInboxScreen(state) : renderOpsTelemetryScreen(state);
}
