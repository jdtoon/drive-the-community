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
  title="Delete this dua?"
  description="This can't be undone."
  onclose={onClose}
>
  {#if previewSnippet}
    <p class="snippet">“{previewSnippet}”</p>
  {/if}

  {#if errorMessage}
    <p class="error-copy" role="alert">{errorMessage}</p>
  {/if}

  {#snippet actions()}
    <Button variant="ghost" onclick={onClose} disabled={busy}>Cancel</Button>
    <Button variant="danger" onclick={onConfirm} disabled={busy}>
      {busy ? "Deleting…" : "Delete"}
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
