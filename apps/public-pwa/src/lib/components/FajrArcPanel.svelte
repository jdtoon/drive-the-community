<script lang="ts">
import type { FajrArcState } from "$lib/state/qiyam.js";

interface Props {
  arc: FajrArcState;
  cityName: string;
}

let { arc, cityName }: Props = $props();

// Semi-circular astrolabe horizon arc (radius 96, circumference of half-circle ~ 301.59)
const ARC_LENGTH = Math.PI * 96;
const dashOffset = $derived(ARC_LENGTH * (1 - Math.min(1, Math.max(0, arc.progress))));
</script>

<section class="fajr-panel" aria-label="Astrolabe Fajr progress">
  <div class="fajr-arc-wrap">
    <svg
      class="fajr-arc-svg"
      viewBox="0 0 240 132"
      role="img"
      aria-label={arc.hasDawnArrived
        ? `Fajr has arrived in ${cityName}`
        : `${arc.remainingLabel} until Fajr at ${arc.fajrTimeLabel} in ${cityName}`}
    >
      <!-- Outer subtle astrolabe guide -->
      <path
        d="M 16 116 A 104 104 0 0 1 224 116"
        fill="none"
        stroke="var(--border-subtle)"
        stroke-width="1"
        stroke-dasharray="2 4"
      />
      <!-- Base horizon track -->
      <path
        d="M 24 116 A 96 96 0 0 1 216 116"
        fill="none"
        stroke="var(--bg-subtle)"
        stroke-width="5"
        stroke-linecap="round"
      />
      <!-- Dawn Copper progress arc -->
      <path
        class="fajr-arc-progress"
        d="M 24 116 A 96 96 0 0 1 216 116"
        fill="none"
        stroke="var(--accent)"
        stroke-width="5"
        stroke-linecap="round"
        stroke-dasharray={ARC_LENGTH}
        stroke-dashoffset={dashOffset}
      />
      <!-- Horizon baseline & cardinal ticks -->
      <line x1="12" y1="116" x2="228" y2="116" stroke="var(--border-subtle)" stroke-width="1" />
      <line x1="120" y1="8" x2="120" y2="16" stroke="var(--accent)" stroke-width="1.5" />
    </svg>

    <div class="fajr-readout">
      {#if arc.hasDawnArrived}
        <p class="fajr-time">00:00</p>
        <p class="fajr-meta">FAJR HAS ARRIVED · {arc.fajrTimeLabel}</p>
      {:else}
        <p class="fajr-time">{arc.remainingLabel}</p>
        <p class="fajr-meta">UNTIL FAJR · {arc.fajrTimeLabel}</p>
      {/if}
      <p class="fajr-city">{cityName} · {arc.windowLabel}</p>
    </div>
  </div>

  {#if arc.hasDawnArrived}
    <p class="dawn-whisper" role="status">
      Fajr has arrived — may your night prayer and quiet duas be accepted.
    </p>
  {/if}
</section>

<style>
  .fajr-panel {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    padding: 14px 12px 10px;
    border-radius: var(--radius-card);
    background-color: var(--bg-card);
    border: 1px solid var(--border-subtle);
  }

  .fajr-arc-wrap {
    position: relative;
    width: 100%;
    max-width: 260px;
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  .fajr-arc-svg {
    width: 100%;
    height: auto;
    display: block;
  }

  .fajr-arc-progress {
    transition: stroke-dashoffset var(--motion-duration-base) var(--motion-ease);
  }

  .fajr-readout {
    margin-top: -54px;
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
  }

  .fajr-time {
    margin: 0;
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 1.55rem;
    font-weight: 500;
    line-height: 1.1;
    color: var(--fg-primary);
  }

  .fajr-meta {
    margin: 0;
    font-family: var(--font-mono);
    font-size: 0.66rem;
    letter-spacing: 0.14em;
    color: var(--accent);
  }

  .fajr-city {
    margin: 4px 0 0;
    font-family: var(--font-mono);
    font-size: 0.7rem;
    color: var(--fg-muted);
  }

  .dawn-whisper {
    margin: 4px 0 0;
    text-align: center;
    font-size: 0.84rem;
    color: var(--qiyam);
  }

  @media (prefers-reduced-motion: reduce) {
    .fajr-arc-progress {
      transition: none;
    }
  }
</style>
