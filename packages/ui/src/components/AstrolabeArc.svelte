<script lang="ts">
interface Props {
  progress: number;
  countdown: string;
  label?: string;
  sublabel?: string;
  class?: string;
}

let {
  progress,
  countdown,
  label = "UNTIL FAJR",
  sublabel,
  class: className = "",
}: Props = $props();

const RADIUS = 90;
const ARC_LENGTH = Math.PI * RADIUS;

const clampedProgress = $derived.by(() => {
  if (!Number.isFinite(progress)) return 0;
  return Math.min(1, Math.max(0, progress));
});

const dashOffset = $derived(ARC_LENGTH * (1 - clampedProgress));
const angle = $derived(Math.PI * clampedProgress);
const markerX = $derived(110 - RADIUS * Math.cos(angle));
const markerY = $derived(102 - RADIUS * Math.sin(angle));
</script>

<figure class="ft-astrolabe {className}" aria-label="{label}: {countdown}">
  <svg
    class="ft-astrolabe__svg"
    viewBox="0 0 220 120"
    role="img"
    aria-hidden="true"
  >
    <line
      x1="12"
      y1="102"
      x2="208"
      y2="102"
      stroke="var(--border-subtle)"
      stroke-width="1"
    />
    <path
      d="M 20 102 A 90 90 0 0 1 200 102"
      fill="none"
      stroke="var(--border-subtle)"
      stroke-width="3"
      stroke-linecap="round"
    />
    <path
      d="M 20 102 A 90 90 0 0 1 200 102"
      fill="none"
      stroke="var(--accent)"
      stroke-width="3"
      stroke-linecap="round"
      stroke-dasharray={ARC_LENGTH}
      stroke-dashoffset={dashOffset}
    />
    <circle
      cx={markerX}
      cy={markerY}
      r="4.5"
      fill="var(--globe-beacon-core)"
      stroke="var(--accent)"
      stroke-width="1.5"
    />
  </svg>

  <figcaption class="ft-astrolabe__readout">
    <span class="ft-astrolabe__countdown">{countdown}</span>
    <span class="ft-astrolabe__label">
      {label}{#if sublabel} · {sublabel}{/if}
    </span>
  </figcaption>
</figure>

<style>
  .ft-astrolabe {
    margin: 0;
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 8px 0 4px;
  }

  .ft-astrolabe__svg {
    width: 100%;
    max-width: 240px;
    height: auto;
    display: block;
  }

  .ft-astrolabe__readout {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    margin-top: -28px;
  }

  .ft-astrolabe__countdown {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 1.5rem;
    font-weight: 500;
    line-height: 1.1;
    color: var(--fg-primary);
  }

  .ft-astrolabe__label {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 0.6875rem;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--fg-muted);
    text-align: center;
  }
</style>
