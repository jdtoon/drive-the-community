<script lang="ts">
import type { CuratedCity, NightWindow } from "@final-third/solar-math";
import { Badge, Button, SurfaceCard } from "@final-third/ui";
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
  loading: boolean;
  offline: boolean;
  wsDegraded: boolean;
  liveLightsAwake: number;
  liveCitiesCount: number;
  onOpenCityPicker: () => void;
  onTogglePreview3am: () => void;
  onDownloadIcs: () => void;
}

let {
  city,
  nightWindow,
  mode,
  hasDawnArrived,
  loading,
  offline,
  wsDegraded,
  liveLightsAwake,
  liveCitiesCount,
  onOpenCityPicker,
  onTogglePreview3am,
  onDownloadIcs,
}: Props = $props();

const localWindow = $derived(formatLocalNightWindow(nightWindow, city.timezone));
const fajrCountdown = $derived(formatCountdownMinutes(nightWindow.minutesUntilFajr));
const isNightOrPreview = $derived(mode === "night" || mode === "preview");
</script>

<SurfaceCard tone="card" reticle padding="md" as="section" class="horizon-card">
  <div class="horizon-sheet">
    <div class="horizon-top">
      <button
        type="button"
        class="city-pill"
        onclick={onOpenCityPicker}
        aria-label={`Change city, currently ${city.name}`}
      >
        <span aria-hidden="true">📍</span>
        <span class="city-pill__name">{city.name}</span>
        <span class="city-pill__sep" aria-hidden="true">·</span>
        <span class="city-pill__action">Change</span>
      </button>

      <div class="horizon-badges">
        {#if isNightOrPreview}
          <Badge tone={mode === "preview" ? "accent" : "qiyam"} mono>
            FAJR IN {fajrCountdown} · YOUR BAND IS LIVE
          </Badge>
        {:else}
          <Badge tone="neutral" mono>{localWindow}</Badge>
        {/if}
      </div>
    </div>

    {#if hasDawnArrived}
      <div class="status-banner status-banner--dawn" role="status">
        <Badge tone="guidance" mono>FAJR ARRIVED</Badge>
        <p class="status-banner__text">
          Fajr has arrived — may your night prayer and quiet duas be accepted.
        </p>
      </div>
    {/if}

    {#if offline}
      <div class="status-banner status-banner--offline" role="status">
        <Badge tone="guidance" mono>OFFLINE</Badge>
        <p class="status-banner__text">
          Cached solar window active · Sending requires a connection.
        </p>
      </div>
    {:else if wsDegraded}
      <div class="status-banner" role="status">
        <Badge tone="neutral" mono>Live arcs paused — cached solar window active</Badge>
      </div>
    {/if}

    <div class="horizon-copy">
      {#if isNightOrPreview}
        <span class="eyebrow">
          {mode === "preview" ? "PREVIEW 3 AM WATCH" : "LOCAL NIGHT WATCH"}
        </span>
        <h2 class="horizon-title">Your city is in the last third of the night.</h2>
        <p class="horizon-desc">
          Your anonymous beacon is softly lit in {city.name} ({localWindow}). Say Ameen for fellow
          believers across the night band or sit in Quiet Qiyam.
        </p>
      {:else}
        <span class="eyebrow">TONIGHT IN {city.name.toUpperCase()}</span>
        <h2 class="horizon-title">Prayers are rising in the quiet dark right now.</h2>
        <p class="horizon-desc">
          Tonight's Last Third in {city.name} runs {localWindow}. Send a private dua straight into
          the active night band or save tonight's window to your calendar.
        </p>
      {/if}
    </div>

    <div class="presence-readout" aria-busy={loading ? "true" : undefined}>
      {#if loading}
        <div class="shimmer-row" aria-label="Loading live night band presence">
          <span class="shimmer-bar"></span>
          <span class="presence-muted">Checking active night band beacons…</span>
        </div>
      {:else if liveLightsAwake === 0}
        <p class="presence-muted">
          The night band is quiet right now — yours can be the first beacon.
        </p>
      {:else}
        <p class="presence-live">
          {liveLightsAwake} {liveLightsAwake === 1 ? "light" : "lights"} awake across
          {liveCitiesCount} {liveCitiesCount === 1 ? "city" : "cities"}
        </p>
      {/if}
    </div>

    <div class="cta-stack">
      {#if isNightOrPreview}
        <a href="/watch" class="cta-primary">Enter Night Watch</a>
        <div class="cta-secondary-row">
          <a href="/qiyam" class="cta-secondary">Quiet Qiyam Mode</a>
          <a href="/my-duas" class="cta-ghost">My Receipts</a>
        </div>
        {#if mode === "preview"}
          <Button variant="ghost" fullWidth onclick={onTogglePreview3am}>
            Exit Preview
          </Button>
        {/if}
      {:else}
        <a href="/compose" class="cta-primary">Send a Dua to Tonight's Watch</a>
        <div class="cta-secondary-row">
          <Button
            variant="secondary"
            fullWidth
            aria-pressed={false}
            onclick={onTogglePreview3am}
          >
            Preview 3 AM Watch
          </Button>
          <Button variant="ghost" fullWidth onclick={onDownloadIcs}>
            Add Tonight .ics
          </Button>
        </div>
      {/if}
    </div>
  </div>
</SurfaceCard>

<style>
  :global(.horizon-card) {
    display: flex;
    flex-direction: column;
  }

  .horizon-sheet {
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-height: 100%;
  }

  .horizon-top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .city-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 44px;
    min-width: 44px;
    max-width: 100%;
    padding: 8px 12px;
    border-radius: var(--radius-button);
    border: 1px solid var(--border-interactive);
    background-color: var(--bg-subtle);
    color: var(--fg-primary);
    font-family: var(--font-sans);
    font-size: 0.84rem;
    font-weight: 500;
    cursor: pointer;
    transition:
      background-color var(--motion-duration-fast) var(--motion-ease),
      border-color var(--motion-duration-fast) var(--motion-ease);
  }

  .city-pill:hover {
    background-color: var(--bg-elevated);
    border-color: var(--accent);
  }

  .city-pill:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  .city-pill__name {
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .city-pill__sep {
    color: var(--fg-muted);
  }

  .city-pill__action {
    color: var(--accent);
    font-size: 0.78rem;
  }

  .horizon-badges {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    max-width: 100%;
  }

  .status-banner {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
    padding: 10px 12px;
    border-radius: var(--radius-button);
    background-color: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
  }

  .status-banner--dawn {
    border-color: color-mix(in srgb, var(--guidance) 45%, transparent);
  }

  .status-banner--offline {
    border-color: color-mix(in srgb, var(--guidance) 38%, transparent);
  }

  .status-banner__text {
    margin: 0;
    font-size: 0.84rem;
    line-height: 1.45;
    color: var(--fg-secondary);
  }

  .horizon-copy {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .eyebrow {
    font-family: var(--font-mono);
    font-size: 0.66rem;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--fg-muted);
  }

  .horizon-title {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.48rem;
    font-weight: 400;
    line-height: 1.2;
    color: var(--fg-primary);
  }

  @media (min-width: 390px) {
    .horizon-title {
      font-size: 1.62rem;
    }
  }

  .horizon-desc {
    margin: 0;
    font-size: 0.875rem;
    line-height: 1.5;
    color: var(--fg-secondary);
  }

  .presence-readout {
    padding: 10px 12px;
    border-radius: var(--radius-button);
    background-color: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
  }

  .presence-muted {
    margin: 0;
    font-size: 0.82rem;
    line-height: 1.45;
    color: var(--fg-muted);
  }

  .presence-live {
    margin: 0;
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 0.78rem;
    color: var(--qiyam);
  }

  .shimmer-row {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .shimmer-bar {
    display: block;
    width: 65%;
    height: 10px;
    border-radius: var(--radius-chip);
    background-color: var(--bg-subtle);
  }

  .cta-stack {
    margin-top: auto;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .cta-secondary-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
  }

  @media (min-width: 360px) {
    .cta-secondary-row {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  .cta-primary,
  .cta-secondary,
  .cta-ghost {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    min-height: 44px;
    min-width: 44px;
    padding: 10px 14px;
    border-radius: var(--radius-button);
    font-family: var(--font-sans);
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.2;
    text-align: center;
    text-decoration: none;
    border: 1px solid transparent;
    transition:
      background-color var(--motion-duration-fast) var(--motion-ease),
      border-color var(--motion-duration-fast) var(--motion-ease),
      color var(--motion-duration-fast) var(--motion-ease);
  }

  .cta-primary {
    background-color: var(--accent);
    color: var(--on-accent);
    border-color: var(--accent);
  }

  .cta-primary:hover {
    background-color: var(--accent-soft);
    border-color: var(--accent-soft);
  }

  .cta-secondary {
    background-color: var(--bg-subtle);
    color: var(--fg-primary);
    border-color: var(--border-interactive);
  }

  .cta-secondary:hover {
    background-color: var(--bg-elevated);
    border-color: var(--accent);
  }

  .cta-ghost {
    background-color: transparent;
    color: var(--fg-secondary);
    border-color: var(--border-subtle);
  }

  .cta-ghost:hover {
    color: var(--fg-primary);
    background-color: var(--bg-subtle);
    border-color: var(--border-interactive);
  }

  .cta-primary:focus-visible,
  .cta-secondary:focus-visible,
  .cta-ghost:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
</style>
