<script lang="ts">
import type { FlagReason } from "@final-third/rpc-types";
import { Button, ModalDialog } from "@final-third/ui";
import { FLAG_REASON_OPTIONS } from "$lib/state/watch.js";

interface Props {
  open: boolean;
  busy: boolean;
  errorMessage: string;
  onClose: () => void;
  onSubmit: (reason: FlagReason) => void;
}

let { open, busy, errorMessage, onClose, onSubmit }: Props = $props();
let selectedReason = $state<FlagReason>("personal_info");

function handleSubmit(): void {
  if (busy) return;
  onSubmit(selectedReason);
}
</script>

<ModalDialog
  {open}
  title="Flag this dua discreetly"
  description="Your report is anonymous and moves this card out of your watch for guardian review."
  onclose={onClose}
>
  <fieldset class="reason-group">
    <legend class="sr-only">Choose a reason for flagging</legend>
    {#each FLAG_REASON_OPTIONS as option (option.value)}
      <label class="reason-option" class:selected={selectedReason === option.value}>
        <input
          type="radio"
          name="flag-reason"
          value={option.value}
          checked={selectedReason === option.value}
          onchange={() => {
            selectedReason = option.value;
          }}
        />
        <span class="reason-text">
          <span class="reason-label">{option.label}</span>
          <span class="reason-detail">{option.detail}</span>
        </span>
      </label>
    {/each}
  </fieldset>

  {#if errorMessage}
    <p class="error-copy" role="alert">{errorMessage}</p>
  {/if}

  {#snippet actions()}
    <Button variant="ghost" onclick={onClose} disabled={busy}>Cancel</Button>
    <Button variant="primary" onclick={handleSubmit} disabled={busy}>
      {busy ? "Sending report…" : "Submit Discreet Report"}
    </Button>
  {/snippet}
</ModalDialog>

<style>
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }

  .reason-group {
    border: 0;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .reason-option {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    min-height: 44px;
    padding: 10px 12px;
    border-radius: var(--radius-button);
    border: 1px solid var(--border-subtle);
    background-color: var(--bg-elevated);
    cursor: pointer;
    transition: border-color var(--motion-duration-fast) var(--motion-ease);
  }

  .reason-option.selected {
    border-color: var(--accent);
    background-color: var(--bg-subtle);
  }

  .reason-option input {
    margin-top: 3px;
    accent-color: var(--accent);
  }

  .reason-text {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .reason-label {
    font-size: 0.9rem;
    font-weight: 600;
    color: var(--fg-primary);
  }

  .reason-detail {
    font-size: 0.8rem;
    line-height: 1.4;
    color: var(--fg-muted);
  }

  .error-copy {
    margin: 0;
    font-size: 0.84rem;
    color: var(--crisis);
  }
</style>
