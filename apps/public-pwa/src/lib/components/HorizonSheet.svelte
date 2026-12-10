<script lang="ts">
import type { CuratedCity, NightWindow } from "@final-third/solar-math";
import { Button } from "@final-third/ui";
import {
  formatCountdownMinutes,
  formatLocalNightWindow,
  type HorizonMode,
} from "$lib/state/horizon.js";

interface Props {
  city: CuratedCity;
  nightWindow: NightWindow;
  mode: HorizonMode;
  hasDawnArrived: boolean;
  onOpenCityPicker: () => void;
  onTogglePreview3am: () => void;
  onDownloadIcs: () => void;
}

let {
  city,
  nightWindow,
  mode,
  hasDawnArrived,
  onOpenCityPicker,
  onTogglePreview3am,
  onDownloadIcs,
}: Props = $props();

const localWindow = $derived(formatLocalNightWindow(nightWindow, city.timezone));
const fajrCountdown = $derived(formatCountdownMinutes(nightWindow.minutesUntilFajr));
const isNightOrPreview = $derived(mode === "night" || mode === "preview");
</script>

<section class="horizon" aria-label="Tonight">
  <button
    type="button"
    class="city-btn"
    onclick={onOpenCityPicker}
    aria-label={`Change city, currently ${city.name}`}
  >
    {city.name}
    <span class="city-btn__action">Change</span>
  </button>

  <div>
    {#if hasDawnArrived}
      <p class="time" role="status">Fajr</p>
    {:else if mode === "night"}
      <p class="time">Fajr in {fajrCountdown}</p>
    {:else}
      <p class="time">{localWindow}</p>
    {/if}
    <p class="time-label">
      {hasDawnArrived ? "The last third has ended" : "Tonight"}
    </p>
  </div>

  <div class="cta-stack">
    {#if isNightOrPreview}
      <a href="/watch" class="cta-primary">Say Ameen</a>
      <a href="/compose" class="cta-secondary">Make dua</a>
    {:else}
      <a href="/compose" class="cta-primary">Make dua</a>
      <div class="cta-secondary-row">
        <Button variant="ghost" fullWidth onclick={onDownloadIcs}>Remind me</Button>
        <Button variant="ghost" fullWidth onclick={onTogglePreview3am}>Preview</Button>
      </div>
    {/if}
  </div>
</section>

<style>
  .horizon {
    display: flex;
    flex-direction: column;
    gap: 8px;
    text-align: center;
  }

  .city-btn {
    align-self: center;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    max-width: 100%;
    padding: 8px 12px;
    border: 0;
    border-radius: var(--radius-button);
    background: transparent;
    color: var(--fg-primary);
    font-family: var(--font-sans);
    font-size: 0.94rem;
    font-weight: 500;
    cursor: pointer;
  }

  .city-btn__action {
    color: var(--accent);
    font-size: 0.8125rem;
  }

  .city-btn:hover .city-btn__action {
    text-decoration: underline;
  }

  .city-btn:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  .time {
    margin: 0;
    font-family: var(--font-display);
    font-size: 2.25rem;
    font-variant-numeric: tabular-nums;
    line-height: 1.15;
    color: var(--fg-primary);
  }

  .time-label {
    margin: 2px 0 0;
    font-size: 0.875rem;
    color: var(--fg-muted);
  }

  .cta-stack {
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: 100%;
    max-width: 420px;
    margin: 0 auto;
  }

  .cta-secondary-row {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  .cta-primary,
  .cta-secondary {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 48px;
    padding: 10px 14px;
    border-radius: var(--radius-button);
    border: 1px solid var(--accent);
    font-size: 0.94rem;
    font-weight: 600;
    text-decoration: none;
    transition:
      background-color var(--motion-duration-fast) var(--motion-ease),
      border-color var(--motion-duration-fast) var(--motion-ease);
  }

  .cta-primary {
    background-color: var(--accent);
    color: var(--on-accent);
  }

  .cta-primary:hover {
    background-color: var(--accent-soft);
    border-color: var(--accent-soft);
  }

  .cta-secondary {
    border-color: var(--border-interactive);
    color: var(--fg-primary);
  }

  .cta-secondary:hover {
    border-color: var(--accent);
  }

  .cta-primary:focus-visible,
  .cta-secondary:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
</style>
