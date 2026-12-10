<script lang="ts">
import { Button } from "@final-third/ui";
import { onMount } from "svelte";
import type { StoredReceipt } from "$lib/storage/receipts.js";
import { buildReceiptLink } from "$lib/storage/receipts.js";

interface Props {
  variant: "approved" | "flagged_review";
  receipt: StoredReceipt;
  saved: boolean;
  onAnother: () => void;
}

let { variant, receipt, saved, onAnother }: Props = $props();
let heading: HTMLHeadingElement | undefined = $state(undefined);
let copyStatus = $state("");

onMount(() => {
  heading?.focus();
});

async function copyLink(): Promise<void> {
  try {
    await navigator.clipboard.writeText(buildReceiptLink(window.location.origin, receipt));
    copyStatus = "Copied. Keep this link to yourself.";
  } catch {
    copyStatus = "Couldn't copy the link.";
  }
}
</script>

<section class="panel" data-guardian-state={variant}>
  <h2 class="title" tabindex="-1" bind:this={heading}>Dua sent.</h2>
  {#if variant === "flagged_review"}
    <p class="copy">A moderator will check it first.</p>
  {/if}
  {#if !saved}
    <p class="copy">Couldn't save it on this device. Copy the link to keep it.</p>
  {/if}
  <div class="actions">
    <a class="link" href="/my-duas">My Duas</a>
    <Button variant="secondary" onclick={copyLink}>Copy link</Button>
    <Button variant="ghost" onclick={onAnother}>Make another</Button>
  </div>
  <p class="status" aria-live="polite">{copyStatus}</p>
</section>

<style>
  .panel {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }

  .title {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.62rem;
    font-weight: 400;
    line-height: 1.18;
  }

  .title:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 4px;
  }

  .copy {
    margin: 0;
    font-size: 0.9rem;
    line-height: 1.55;
    color: var(--fg-secondary);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }

  .link {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 10px 14px;
    border-radius: var(--radius-button);
    border: 1px solid var(--border-interactive);
    background-color: var(--bg-subtle);
    color: var(--fg-primary);
    font-size: 0.875rem;
    font-weight: 600;
    text-decoration: none;
  }

  .link:hover {
    border-color: var(--accent);
  }

  .status {
    margin: 0;
    min-height: 1.2em;
    font-size: 0.8125rem;
    color: var(--fg-muted);
  }
</style>
