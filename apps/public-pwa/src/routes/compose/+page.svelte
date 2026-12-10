<script lang="ts">
import type { DuaCategory } from "@final-third/rpc-types";
import {
  type CuratedCity,
  computeActiveFinalThirdBand,
} from "@final-third/solar-math";
import { Button, CategoryChip } from "@final-third/ui";
import { tick } from "svelte";
import CareSanctuary from "$lib/components/CareSanctuary.svelte";
import HowItWorks from "$lib/components/HowItWorks.svelte";
import ReceiptPanel from "$lib/components/ReceiptPanel.svelte";
import { CelestialGlobe } from "$lib/globe/index.js";
import {
  buildSubmitRequest,
  CATEGORY_LABELS,
  COMPOSER_CATEGORIES,
  type ComposerOutcome,
  canSubmit,
  counterLabel,
  DUA_MAX_CHARS,
  type OriginChoice,
  PRIVACY_PLEDGE,
  rejectionMessage,
  submitDua,
  UNKNOWN_ORIGIN_LABEL,
} from "$lib/state/composer.js";
import { detectInitialCity } from "$lib/state/horizon.js";
import { getDeviceStorage, saveReceipt } from "$lib/storage/receipts.js";

const city: CuratedCity = detectInitialCity(
  typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC",
);

let text = $state("");
let category = $state<DuaCategory | null>(null);
let origin = $state<OriginChoice>("city");
let busy = $state(false);
let howOpen = $state(false);
let outcome = $state<ComposerOutcome | null>(null);
let receiptSaved = $state(false);
let guidanceEl: HTMLParagraphElement | undefined = $state(undefined);
let globe: ReturnType<typeof CelestialGlobe> | undefined = $state(undefined);

const submittable = $derived(canSubmit(text, category, busy));
const showForm = $derived(
  outcome === null || outcome.kind === "soft_rejected" || outcome.kind === "error",
);

async function handleSubmit(event: SubmitEvent): Promise<void> {
  event.preventDefault();
  if (category === null || !canSubmit(text, category, busy)) return;
  busy = true;
  outcome = null;
  const request = buildSubmitRequest(text, category, origin, city);
  const result = await submitDua(fetch, request, new Date());
  busy = false;
  outcome = result;

  if (result.kind === "approved" || result.kind === "flagged_review") {
    receiptSaved = saveReceipt(getDeviceStorage(), result.receipt, new Date());
    text = "";
  } else if (result.kind === "crisis_intercept") {
    // Crisis text is never kept: clear the draft from memory immediately.
    text = "";
  } else {
    await tick();
    guidanceEl?.focus();
  }
  if (result.kind === "approved") {
    await tick();
    launchComet();
  }
}

function launchComet(): void {
  const band = computeActiveFinalThirdBand(new Date());
  const from =
    origin === "city"
      ? { lat: city.lat, lon: city.lon, label: city.name }
      : { lat: 8, lon: band.centerLon - 45, label: UNKNOWN_ORIGIN_LABEL };
  globe?.pushArc({
    kind: "dua",
    from,
    to: { lat: 18, lon: band.centerLon, label: "the last third" },
  });
}

function reset(): void {
  outcome = null;
  text = "";
  category = null;
}
</script>

<svelte:head>
  <title>Make dua — Thuluth</title>
</svelte:head>

<section class="composer" aria-label="Make dua">
  {#if outcome?.kind === "crisis_intercept"}
    <CareSanctuary onReturn={reset} />
  {:else if outcome?.kind === "approved" || outcome?.kind === "flagged_review"}
    {#if outcome.kind === "approved"}
      <div class="comet-stage">
        <CelestialGlobe bind:this={globe} userCity={city} autoSpin={false} nightMode showControls={false} />
      </div>
    {/if}
    <ReceiptPanel
      variant={outcome.kind}
      receipt={outcome.receipt}
      saved={receiptSaved}
      onAnother={reset}
    />
  {/if}

  {#if showForm}
    <form class="form" onsubmit={handleSubmit} aria-busy={busy}>
      <h1 class="title">Make dua</h1>

      <div class="group">
        <textarea
          id="dua-text"
          class="dua-input"
          rows="3"
          maxlength={DUA_MAX_CHARS}
          placeholder="Ya Allah…"
          bind:value={text}
          aria-label="Your dua"
          aria-describedby="dua-counter dua-pledge"
        ></textarea>
        <span id="dua-counter" class="counter">{counterLabel(text.length)}</span>
      </div>

      <div class="chips" role="group" aria-label="What is it about?">
        {#each COMPOSER_CATEGORIES as key (key)}
          <CategoryChip
            label={CATEGORY_LABELS[key]}
            selected={category === key}
            onclick={() => {
              category = key;
            }}
          />
        {/each}
      </div>

      <fieldset class="origin">
        <legend class="sr-only">Show your city?</legend>
        <label class="radio">
          <input type="radio" name="origin" value="city" bind:group={origin} />
          {city.name}
        </label>
        <label class="radio">
          <input type="radio" name="origin" value="earth" bind:group={origin} />
          Hide city
        </label>
      </fieldset>

      <div aria-live="polite" class="feedback">
        {#if outcome?.kind === "soft_rejected"}
          <p
            class="guidance"
            data-guardian-state={outcome.reasonCode === "REGION_PAUSED"
              ? "region_paused"
              : outcome.reasonCode === "REGION_SLOW_MODE"
                ? "region_slow_mode"
                : "soft_rejected"}
            tabindex="-1"
            bind:this={guidanceEl}
          >
            {rejectionMessage(outcome.reasonCode)}
          </p>
        {:else if outcome?.kind === "error"}
          <p class="guidance" tabindex="-1" bind:this={guidanceEl}>{outcome.message}</p>
        {/if}
      </div>

      <p id="dua-pledge" class="pledge">{PRIVACY_PLEDGE}</p>
      <Button type="submit" fullWidth disabled={!submittable} loading={busy}>Send</Button>
      <button
        type="button"
        class="how-btn"
        onclick={() => {
          howOpen = true;
        }}
      >
        How this works
      </button>
    </form>
  {/if}
</section>

<HowItWorks
  open={howOpen}
  onClose={() => {
    howOpen = false;
  }}
/>

<style>
  .composer {
    max-width: 640px;
    width: 100%;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .comet-stage {
    width: 100%;
    max-width: 360px;
    margin: 0 auto;
  }

  .form {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 16px;
  }

  .title {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.62rem;
    font-weight: 400;
    line-height: 1.18;
    color: var(--fg-primary);
  }

  .group {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .dua-input {
    width: 100%;
    box-sizing: border-box;
    resize: vertical;
    padding: 14px;
    border-radius: var(--radius-button);
    border: 1px solid var(--border-interactive);
    background-color: var(--bg-elevated);
    color: var(--fg-primary);
    font-family: var(--font-display);
    font-size: 1.32rem;
    line-height: 1.48;
  }

  .dua-input:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .counter {
    align-self: flex-end;
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 0.72rem;
    color: var(--fg-muted);
  }

  .origin {
    display: flex;
    flex-wrap: wrap;
    gap: 0 24px;
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }

  .radio {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 44px;
    font-size: 0.9rem;
    color: var(--fg-primary);
  }

  .radio input {
    width: 20px;
    height: 20px;
    accent-color: var(--accent);
  }

  .feedback:empty {
    display: none;
  }

  .guidance {
    margin: 0;
    padding: 12px 14px;
    border-radius: var(--radius-button);
    border: 1px solid var(--guidance);
    background-color: var(--bg-subtle);
    color: var(--guidance);
    font-size: 0.9rem;
    line-height: 1.5;
  }

  .guidance:focus-visible {
    outline: 2px solid var(--guidance);
    outline-offset: 2px;
  }

  .pledge {
    margin: 0;
    font-size: 0.875rem;
    line-height: 1.5;
    color: var(--fg-secondary);
  }

  .how-btn {
    align-self: center;
    min-height: 44px;
    padding: 8px 12px;
    border: 0;
    border-radius: var(--radius-button);
    background: transparent;
    color: var(--accent);
    font: inherit;
    font-size: 0.8125rem;
    cursor: pointer;
  }

  .how-btn:hover {
    text-decoration: underline;
  }

  .how-btn:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
  }
</style>
