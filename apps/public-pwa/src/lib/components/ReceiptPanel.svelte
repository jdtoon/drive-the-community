<script lang="ts">
import { Badge, Button, SurfaceCard } from "@final-third/ui";
import { onMount } from "svelte";
import type { StoredReceipt } from "$lib/storage/receipts.js";
import { buildReceiptLink } from "$lib/storage/receipts.js";

interface Props {
  variant: "approved" | "flagged_review";
  receipt: StoredReceipt;
  message?: string;
  saved: boolean;
  onAnother: () => void;
}

let { variant, receipt, message = "", saved, onAnother }: Props = $props();
let heading: HTMLHeadingElement | undefined = $state(undefined);
let copyStatus = $state("");

onMount(() => {
  heading?.focus();
});

async function copyLink(): Promise<void> {
  try {
    await navigator.clipboard.writeText(buildReceiptLink(window.location.origin, receipt));
    copyStatus = "Private receipt link copied. Keep it somewhere only you can see.";
  } catch {
    copyStatus = "Couldn't copy automatically. Your receipt is still saved on this device.";
  }
}
</script>

<SurfaceCard tone="card" reticle padding="lg" as="section">
  <div class="panel" data-guardian-state={variant}>
    {#if variant === "approved"}
      <Badge tone="qiyam" mono>AI ADAB GUARDIAN · APPROVED</Badge>
      <h2 class="title ok" tabindex="-1" bind:this={heading}>Your dua is rising.</h2>
      <p class="copy">It is travelling across the night sky now. Watchers will say Ameen.</p>
    {:else}
      <Badge tone="guidance" mono>AI ADAB GUARDIAN · BRIEF REVIEW</Badge>
      <h2 class="title hold" tabindex="-1" bind:this={heading}>A moderator is taking a quiet look.</h2>
      <p class="copy">
        {message || "Your note is held briefly before it joins the night sky."}
        You don't need to do anything.
      </p>
    {/if}
    <p class="copy">
      {saved
        ? "A private receipt is saved on this device only."
        : "We couldn't save a receipt on this device — copy the private link below to keep it."}
    </p>
    <div class="actions">
      <Button variant="secondary" onclick={copyLink}>Copy Private Receipt Link</Button>
      <a class="link" href="/my-duas">My Private Duas</a>
      <Button variant="ghost" onclick={onAnother}>Write another dua</Button>
    </div>
    <p class="status" aria-live="polite">{copyStatus}</p>
  </div>
</SurfaceCard>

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

  .ok {
    color: var(--qiyam);
  }

  .hold {
    color: var(--guidance);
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
    font-family: var(--font-mono);
    font-size: 0.72rem;
    color: var(--fg-muted);
  }
</style>
