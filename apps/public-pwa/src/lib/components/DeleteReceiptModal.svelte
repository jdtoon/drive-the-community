<script lang="ts">
import { Button, ModalDialog } from "@final-third/ui";

interface Props {
  open: boolean;
  busy: boolean;
  previewSnippet: string;
  errorMessage: string;
  onClose: () => void;
  onConfirm: () => void;
}

let { open, busy, previewSnippet, errorMessage, onClose, onConfirm }: Props = $props();
</script>

<ModalDialog
  {open}
  title="Remove this dua permanently?"
  description="It will be erased immediately from the active shard and this device."
  onclose={onClose}
>
  {#if previewSnippet}
    <p class="snippet">“{previewSnippet}”</p>
  {/if}

  {#if errorMessage}
    <p class="error-copy" role="alert">{errorMessage}</p>
  {/if}

  {#snippet actions()}
    <Button variant="ghost" onclick={onClose} disabled={busy}>Keep Dua</Button>
    <Button variant="danger" onclick={onConfirm} disabled={busy}>
      {busy ? "Deleting…" : "Delete Permanently"}
    </Button>
  {/snippet}
</ModalDialog>

<style>
  .snippet {
    margin: 0;
    padding: 10px 12px;
    border-radius: var(--radius-button);
    border: 1px solid var(--border-subtle);
    background-color: var(--bg-elevated);
    font-family: var(--font-display);
    font-size: 1.05rem;
    color: var(--fg-secondary);
    overflow-wrap: anywhere;
  }

  .error-copy {
    margin: 0;
    font-size: 0.84rem;
    color: var(--crisis);
  }
</style>
