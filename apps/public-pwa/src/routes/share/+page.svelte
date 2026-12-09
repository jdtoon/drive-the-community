<script lang="ts">
import { page } from "$app/state";
import { computeNightWindow } from "@final-third/solar-math";
import { Badge, Button, SurfaceCard } from "@final-third/ui";
import { onMount } from "svelte";
import {
  buildShareFileName,
  type NightCardInput,
  renderNightCardPngBlob,
  renderNightCardToCanvas,
} from "$lib/share/render-night-card.js";
import { detectInitialCity, formatLocalNightWindow } from "$lib/state/horizon.js";
import { computeFajrArcProgress } from "$lib/state/qiyam.js";
import { getShellStatusContext } from "$lib/state/shell-context.js";

const shellStatus = getShellStatusContext();

let canvasEl: HTMLCanvasElement | undefined = $state(undefined);
let timezone = $state("UTC");
let now = $state(new Date());
let busy = $state(false);
let statusMessage = $state("");
let errorMessage = $state("");
let canNativeShare = $state(false);

const localCity = $derived(detectInitialCity(timezone));
const nightWindow = $derived(computeNightWindow(localCity.lat, localCity.lon, now));
const fajrArc = $derived(computeFajrArcProgress(nightWindow, timezone, now));

const cardInput = $derived.by((): NightCardInput => {
  const params = page.url.searchParams;
  const rawAmeens = Number.parseInt(params.get("ameens") ?? "0", 10);
  const ameenCount = Number.isFinite(rawAmeens) && rawAmeens > 0 ? rawAmeens : 0;
  const cityParam = params.get("city")?.trim();
  const citiesParam = params.get("cities")?.trim();
  const citiesReached = citiesParam
    ? citiesParam
        .split(",")
        .map((c) => c.trim())
        .filter((c) => c.length > 0)
        .slice(0, 4)
    : [];

  const dateLabel = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(now);

  return {
    cityName: cityParam || localCity.name,
    ameenCount,
    citiesReached,
    windowLabel: formatLocalNightWindow(nightWindow, timezone),
    fajrCountdownLabel: fajrArc.hasDawnArrived
      ? "Fajr has arrived"
      : `Fajr in ${fajrArc.remainingLabel}`,
    dateLabel,
  };
});

$effect(() => {
  if (!canvasEl) return;
  try {
    renderNightCardToCanvas(canvasEl, cardInput);
  } catch {
    errorMessage = "Unable to render the 9:16 preview card on this browser.";
  }
});

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function handleDownloadPng(): Promise<void> {
  if (!canvasEl || busy) return;
  busy = true;
  errorMessage = "";
  statusMessage = "";
  try {
    const blob = await renderNightCardPngBlob(canvasEl, cardInput);
    const filename = buildShareFileName(now);
    triggerBlobDownload(blob, filename);
    statusMessage = `Downloaded ${filename} (1080×1920 Zero-PII PNG).`;
  } catch {
    errorMessage = "Could not export PNG. Please try again.";
  } finally {
    busy = false;
  }
}

async function handleNativeShare(): Promise<void> {
  if (!canvasEl || busy) return;
  busy = true;
  errorMessage = "";
  statusMessage = "";
  try {
    const blob = await renderNightCardPngBlob(canvasEl, cardInput);
    const filename = buildShareFileName(now);
    const file = new File([blob], filename, { type: "image/png" });

    if (
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function" &&
      typeof navigator.canShare === "function" &&
      navigator.canShare({ files: [file] })
    ) {
      await navigator.share({
        title: "The Final Third — Night Milestone",
        text: "Awake in the quiet third of the night. Zero accounts, zero dua text.",
        files: [file],
      });
      statusMessage = "Shared Zero-PII 9:16 night card.";
    } else {
      triggerBlobDownload(blob, filename);
      statusMessage = `Native file share unavailable — downloaded ${filename} instead.`;
    }
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      statusMessage = "Share cancelled.";
    } else {
      errorMessage = "Could not share card. Try Download PNG instead.";
    }
  } finally {
    busy = false;
  }
}

onMount(() => {
  timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  if (shellStatus) {
    shellStatus.modeBadge = "ZERO PII";
    shellStatus.modeTone = "qiyam";
    shellStatus.offline = typeof navigator !== "undefined" ? !navigator.onLine : false;
  }
});
</script>

<svelte:head>
  <title>Zero-PII Night Card — The Final Third</title>
</svelte:head>

<div class="share-layout">
  <div class="share-stage">
    <div class="canvas-frame">
      <canvas
        bind:this={canvasEl}
        class="share-canvas"
        width="1080"
        height="1920"
        aria-label="Zero-PII 9 by 16 Night Milestone Card preview"
      ></canvas>
    </div>
  </div>

  <div class="share-panel">
    <SurfaceCard tone="card" reticle padding="lg" as="section">
      <div class="share-card-body">
        <div class="share-badges">
          <Badge tone="qiyam" mono>VERIFIED ZERO-PII</Badge>
          <Badge tone="neutral" mono>1080×1920 · 9:16</Badge>
        </div>

        <h1 class="share-title">Share Night Card</h1>
        <p class="share-copy">
          Zero dua text · Zero identity · Built on-device. Only your coarse city horizon, local
          Final Third window, and aggregate Ameen milestone are rendered onto this 9:16 story PNG.
        </p>

        <div class="share-actions">
          <Button variant="primary" fullWidth disabled={busy} onclick={handleNativeShare}>
            {busy ? "Preparing 9:16 card…" : canNativeShare ? "Share Card" : "Share / Save PNG"}
          </Button>
          <Button variant="secondary" fullWidth disabled={busy} onclick={handleDownloadPng}>
            Download PNG (1080×1920)
          </Button>
        </div>

        {#if statusMessage}
          <p class="status-msg" role="status" aria-live="polite">{statusMessage}</p>
        {/if}
        {#if errorMessage}
          <p class="error-msg" role="alert">{errorMessage}</p>
        {/if}

        <div class="share-back-row">
          <a href="/my-duas" class="back-link">← My Private Duas</a>
          <a href="/qiyam" class="back-link">Quiet Qiyam →</a>
        </div>
      </div>
    </SurfaceCard>
  </div>
</div>

<style>
  .share-layout {
    width: 100%;
    max-width: 960px;
    margin: 0 auto;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
    align-items: start;
  }

  @media (min-width: 960px) {
    .share-layout {
      grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.05fr);
      gap: 24px;
    }
  }

  .share-stage {
    display: flex;
    justify-content: center;
  }

  .canvas-frame {
    width: 100%;
    max-width: 310px;
    border-radius: var(--radius-card);
    border: 1px solid var(--border-subtle);
    overflow: hidden;
    background-color: var(--bg-canvas);
  }

  .share-canvas {
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 9 / 16;
  }

  .share-card-body {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .share-badges {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .share-title {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.62rem;
    font-weight: 400;
    line-height: 1.18;
    color: var(--fg-primary);
  }

  .share-copy {
    margin: 0;
    font-size: 0.9rem;
    line-height: 1.55;
    color: var(--fg-secondary);
  }

  .share-actions {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .status-msg {
    margin: 0;
    font-family: var(--font-mono);
    font-size: 0.74rem;
    color: var(--qiyam);
  }

  .error-msg {
    margin: 0;
    font-family: var(--font-mono);
    font-size: 0.74rem;
    color: var(--crisis);
  }

  .share-back-row {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 8px;
    padding-top: 8px;
    border-top: 1px solid var(--border-subtle);
  }

  .back-link {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 6px 10px;
    border-radius: var(--radius-button);
    color: var(--fg-secondary);
    font-size: 0.84rem;
    text-decoration: none;
  }

  .back-link:hover {
    color: var(--accent);
  }

  .back-link:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
</style>
