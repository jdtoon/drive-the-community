<script lang="ts">
import type { DuaCategory } from "@final-third/rpc-types";
import {
  type CuratedCity,
  computeActiveFinalThirdBand,
} from "@final-third/solar-math";
import { Badge, Button, CategoryChip, SurfaceCard } from "@final-third/ui";
import { tick } from "svelte";
import CareSanctuary from "$lib/components/CareSanctuary.svelte";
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
    to: { lat: 18, lon: band.centerLon, label: "the last third of the night" },
  });
}

function reset(): void {
  outcome = null;
  text = "";
  category = null;
}
</script>

<svelte:head>
  <title>Private Dua Composer — Thuluth</title>
</svelte:head>

<section class="composer" aria-label="Private Dua Composer">
  {#if outcome?.kind === "crisis_intercept"}
    <CareSanctuary onReturn={reset} />
  {:else if outcome?.kind === "approved" || outcome?.kind === "flagged_review"}
    {#if outcome.kind === "approved"}
      <div class="comet-stage">
        <CelestialGlobe bind:this={globe} userCity={city} autoSpin={false} nightMode />
      </div>
    {/if}
    <ReceiptPanel
      variant={outcome.kind}
      receipt={outcome.receipt}
      message={outcome.kind === "flagged_review" ? outcome.message : ""}
      saved={receiptSaved}
      onAnother={reset}
    />
  {/if}

  {#if showForm}
    <SurfaceCard tone="card" reticle padding="lg" as="article">
      <form class="form" onsubmit={handleSubmit} aria-busy={busy}>
        <Badge tone="accent" mono>SCREEN 03 · PRIVATE DUA</Badge>
        <h1 class="title">Send a dua into the night.</h1>

        <div class="group" role="group" aria-labelledby="cat-label">
          <span id="cat-label" class="label">What is it about?</span>
          <div class="chips">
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
        </div>

        <div class="group">
          <label class="label" for="dua-text">Your dua</label>
          <textarea
            id="dua-text"
            class="dua-input"
            rows="5"
            maxlength={DUA_MAX_CHARS}
            placeholder="O Allah, ease the heart of someone tonight…"
            bind:value={text}
            aria-describedby="dua-counter dua-pledge"
          ></textarea>
          <span id="dua-counter" class="counter">{counterLabel(text.length)}</span>
        </div>

        <fieldset class="group origin">
          <legend class="label">Where from?</legend>
          <label class="radio">
            <input type="radio" name="origin" value="city" bind:group={origin} />
            {city.name}
          </label>
          <label class="radio">
            <input type="radio" name="origin" value="earth" bind:group={origin} />
            {UNKNOWN_ORIGIN_LABEL}
          </label>
        </fieldset>

        <div aria-live="polite" class="feedback">
          {#if outcome?.kind === "soft_rejected" && (outcome.reasonCode === "REGION_PAUSED" || outcome.reasonCode === "REGION_SLOW_MODE")}
            <div
              class="guidance"
              role="status"
              data-guardian-state={outcome.reasonCode === "REGION_PAUSED" ? "region_paused" : "region_slow_mode"}
              tabindex="-1"
              bind:this={guidanceEl}
            >
              <strong>
                {outcome.reasonCode === "REGION_PAUSED"
                  ? "Brief regional maintenance:"
                  : "Calm slow-mode active:"}
              </strong>
              {outcome.guidance} Your draft is safe here — you can try sending again shortly.
            </div>
          {:else if outcome?.kind === "soft_rejected"}
            <p class="guidance" data-guardian-state="soft_rejected" tabindex="-1" bind:this={guidanceEl}>
              <strong>A gentle note:</strong>
              {outcome.guidance} Your draft is still here — edit it and try again.
            </p>
          {:else if outcome?.kind === "error"}
            <p class="guidance" tabindex="-1" bind:this={guidanceEl}>{outcome.message}</p>
          {/if}
        </div>

        <p id="dua-pledge" class="pledge">{PRIVACY_PLEDGE}</p>
        <Button type="submit" fullWidth disabled={!submittable} loading={busy}>
          Send dua
        </Button>
      </form>
    </SurfaceCard>
  {/if}
</section>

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

  .label {
    font-family: var(--font-mono);
    font-size: 0.66rem;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--fg-muted);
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
    gap: 4px;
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
    font-family: var(--font-mono);
    font-size: 0.7rem;
    line-height: 1.5;
    color: var(--fg-muted);
  }
</style>
