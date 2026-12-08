<script lang="ts">
import type { RegionControlsSnapshot, RegionControlState, RegionShard } from "@final-third/rpc-types";
import { Badge, Button, ModalDialog, SurfaceCard } from "@final-third/ui";

interface Props {
  controls: RegionControlsSnapshot;
  isAuditor: boolean;
  onconfirm: (
    shard: RegionShard,
    nextSlowMode: boolean,
    nextPaused: boolean,
    reasonNote: string,
  ) => Promise<string | null>;
}

interface PendingControlModal {
  readonly state: RegionControlState;
  readonly nextSlowMode: boolean;
  readonly nextPaused: boolean;
  readonly actionLabel: string;
}

let { controls, isAuditor, onconfirm }: Props = $props();

let modalState = $state<PendingControlModal | null>(null);
let reasonNote = $state("");
let submitting = $state(false);
let modalError = $state<string | null>(null);

const orderedControls = $derived([
  controls.controls.emea,
  controls.controls.apac,
  controls.controls.americas,
]);

function openControlModal(
  state: RegionControlState,
  kind: "slowMode" | "paused",
) {
  const nextSlowMode = kind === "slowMode" ? !state.slowMode : state.slowMode;
  const nextPaused = kind === "paused" ? !state.paused : state.paused;
  const actionLabel =
    kind === "slowMode"
      ? `${nextSlowMode ? "Enable" : "Disable"} Slow-Mode on ${state.shard.toUpperCase()}`
      : `${nextPaused ? "Enable" : "Lift"} Emergency Pause on ${state.shard.toUpperCase()}`;

  modalState = { state, nextSlowMode, nextPaused, actionLabel };
  reasonNote = "";
  modalError = null;
}

function closeModal() {
  if (submitting) return;
  modalState = null;
  reasonNote = "";
  modalError = null;
}

async function handleConfirm() {
  if (!modalState) return;
  const trimmed = reasonNote.trim();
  if (trimmed.length < 5) {
    modalError = "Reason note must be at least 5 characters.";
    return;
  }

  submitting = true;
  modalError = null;
  const err = await onconfirm(
    modalState.state.shard,
    modalState.nextSlowMode,
    modalState.nextPaused,
    trimmed,
  );
  submitting = false;

  if (err !== null) {
    modalError = err;
    return;
  }
  modalState = null;
  reasonNote = "";
}

const trimmedLen = $derived(reasonNote.trim().length);
</script>

<section class="controls-section" aria-labelledby="controls-heading">
  <div class="section-head">
    <h2 id="controls-heading" class="section-title">Regional Guardrail Controls</h2>
    <Badge tone={isAuditor ? "guidance" : "ops"} mono>
      {isAuditor ? "READ-ONLY" : "LIVE CONTROLS"}
    </Badge>
  </div>

  <div class="controls-grid">
    {#each orderedControls as ctrl (ctrl.shard)}
      <SurfaceCard tone="card" reticle={true} padding="md">
        <div class="control-card">
          <div class="control-card__head">
            <Badge tone="ops" mono>{ctrl.shard}</Badge>
            <div class="control-card__pills">
              <Badge tone={ctrl.slowMode ? "guidance" : "neutral"} mono>
                {ctrl.slowMode ? "SLOW-MODE ON" : "NORMAL PACE"}
              </Badge>
              <Badge tone={ctrl.paused ? "crisis" : "qiyam"} mono>
                {ctrl.paused ? "PAUSED" : "ACTIVE"}
              </Badge>
            </div>
          </div>

          <p class="control-card__note">{ctrl.reasonNote}</p>
          <span class="control-card__time">Updated: {ctrl.updatedAt}</span>

          <div class="control-card__actions">
            <Button
              variant="secondary"
              disabled={isAuditor}
              aria-pressed={ctrl.slowMode}
              onclick={() => openControlModal(ctrl, "slowMode")}
            >
              {ctrl.slowMode ? "Disable Slow-Mode" : "Enable Slow-Mode"}
            </Button>
            <Button
              variant={ctrl.paused ? "primary" : "danger"}
              disabled={isAuditor}
              aria-pressed={ctrl.paused}
              onclick={() => openControlModal(ctrl, "paused")}
            >
              {ctrl.paused ? "Resume Shard" : "Emergency Pause"}
            </Button>
          </div>
        </div>
      </SurfaceCard>
    {/each}
  </div>
</section>

<ModalDialog
  open={modalState !== null}
  title={modalState ? modalState.actionLabel : "Confirm Shard Control"}
  description="Updating regional controls takes effect immediately on public submissions and writes an immutable audit event."
  onclose={closeModal}
>
  <label class="modal-label" for="control-reason-note">
    Mandatory Reason Note (minimum 5 characters)
  </label>
  <textarea
    id="control-reason-note"
    class="modal-textarea"
    rows="3"
    maxlength="500"
    bind:value={reasonNote}
    placeholder="Document the operational reason for this shard state change..."
  ></textarea>
  <div class="modal-counter">
    <span>{trimmedLen} / 500 characters</span>
    <span>{trimmedLen >= 5 ? "Ready" : "Need 5+ chars"}</span>
  </div>

  {#if modalError}
    <p class="modal-error" role="alert">{modalError}</p>
  {/if}

  {#snippet actions()}
    <Button variant="ghost" disabled={submitting} onclick={closeModal}>Cancel</Button>
    <Button
      variant={modalState?.nextPaused ? "danger" : "primary"}
      loading={submitting}
      disabled={trimmedLen < 5}
      onclick={handleConfirm}
    >
      Confirm Control Change
    </Button>
  {/snippet}
</ModalDialog>

<style>
  .controls-section {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .section-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .section-title {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.32rem;
    font-weight: 400;
    color: var(--fg-primary);
  }

  .controls-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
  }

  .control-card {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .control-card__head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }

  .control-card__pills {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .control-card__note {
    margin: 0;
    font-size: 0.88rem;
    color: var(--fg-secondary);
    overflow-wrap: anywhere;
  }

  .control-card__time {
    font-family: var(--font-mono);
    font-size: 0.7rem;
    color: var(--fg-muted);
    overflow-wrap: anywhere;
  }

  .control-card__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    padding-top: 4px;
  }

  .modal-label {
    font-size: 0.84rem;
    font-weight: 500;
    color: var(--fg-secondary);
  }

  .modal-textarea {
    width: 100%;
    min-height: 88px;
    padding: 10px 12px;
    border-radius: var(--radius-input);
    border: 1px solid var(--border-interactive);
    background-color: var(--bg-elevated);
    color: var(--fg-primary);
    font-family: var(--font-sans);
    font-size: 0.9rem;
    resize: vertical;
  }

  .modal-counter {
    display: flex;
    justify-content: space-between;
    font-family: var(--font-mono);
    font-size: 0.72rem;
    color: var(--fg-muted);
  }

  .modal-error {
    margin: 0;
    font-size: 0.84rem;
    color: var(--crisis);
  }

  @media (max-width: 900px) {
    .controls-grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
