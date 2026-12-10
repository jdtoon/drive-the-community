<script lang="ts">
import { SurfaceCard } from "@final-third/ui";
import { onMount } from "svelte";

interface Props {
  onReturn: () => void;
}

let { onReturn }: Props = $props();
let heading: HTMLHeadingElement | undefined = $state(undefined);

onMount(() => {
  heading?.focus();
});
</script>

<SurfaceCard tone="card" reticle padding="lg" as="section" class="care">
  <div class="care-body" data-guardian-state="crisis_intercept">
    <h2 class="care-title" tabindex="-1" bind:this={heading}>You are not alone.</h2>
    <p class="care-copy">
      Your dua was not posted or saved. If you might hurt yourself, please talk to someone now.
    </p>
    <ul class="helplines">
      <li><a href="tel:0800567567">SADAG (South Africa) · 0800 567 567</a></li>
      <li><a href="tel:988">988 Suicide &amp; Crisis Lifeline (US) · 988</a></li>
      <li>
        <a href="https://findahelpline.com" rel="noopener noreferrer" target="_blank">
          findahelpline.com · Other countries
        </a>
      </li>
    </ul>
    <a class="care-link" href="/qiyam">Read Quran</a>
    <button type="button" class="care-return" onclick={onReturn}>Back</button>
  </div>
</SurfaceCard>

<style>
  .care-body {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }

  .care-title {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.62rem;
    font-weight: 400;
    line-height: 1.18;
    color: var(--crisis);
  }

  .care-title:focus-visible {
    outline: 2px solid var(--crisis);
    outline-offset: 4px;
  }

  .care-copy {
    margin: 0;
    font-size: 0.9rem;
    line-height: 1.55;
    color: var(--fg-secondary);
  }

  .helplines {
    list-style: none;
    margin: 0;
    padding: 0;
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .helplines a,
  .care-link,
  .care-return {
    display: flex;
    align-items: center;
    min-height: 44px;
    padding: 10px 14px;
    border-radius: var(--radius-button);
    border: 1px solid var(--crisis);
    background-color: var(--bg-subtle);
    color: var(--fg-primary);
    font: inherit;
    font-size: 0.875rem;
    font-weight: 600;
    text-decoration: none;
    cursor: pointer;
  }

  .care-link,
  .care-return {
    border-color: var(--border-interactive);
  }

  .helplines a:hover,
  .care-link:hover,
  .care-return:hover {
    border-color: var(--accent);
  }

  .helplines a:focus-visible,
  .care-link:focus-visible,
  .care-return:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
</style>
