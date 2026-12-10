<script lang="ts">
import { page } from "$app/state";
import { computeNightWindow } from "@final-third/solar-math";
import { Button } from "@final-third/ui";
import { onMount } from "svelte";
import {
  buildShareFileName,
  type NightCardInput,
  renderNightCardPngBlob,
  renderNightCardToCanvas,
} from "$lib/share/render-night-card.js";
import { detectInitialCity, formatLocalNightWindow } from "$lib/state/horizon.js";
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
    dateLabel,
  };
});

$effect(() => {
  if (!canvasEl) return;
  try {
    renderNightCardToCanvas(canvasEl, cardInput);
  } catch {
    errorMessage = "Couldn't make the image.";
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
    statusMessage = "Saved.";
  } catch {
    errorMessage = "Couldn't save. Try again.";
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
        title: "Thuluth",
        text: "The last third of the night.",
        files: [file],
      });
      statusMessage = "Shared.";
    } else {
      triggerBlobDownload(blob, filename);
      statusMessage = "Saved.";
    }
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      statusMessage = "";
    } else {
      errorMessage = "Couldn't share. Try Save image.";
    }
  } finally {
    busy = false;
  }
}

onMount(() => {
  timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  if (shellStatus) {
    shellStatus.offline = typeof navigator !== "undefined" ? !navigator.onLine : false;
  }
});
</script>

<svelte:head>
  <title>Share — Thuluth</title>
</svelte:head>

<div class="share-layout">
  <div class="share-stage">
    <div class="canvas-frame">
      <canvas
        bind:this={canvasEl}
        class="share-canvas"
        width="1080"
        height="1920"
        aria-label="Image to share"
      ></canvas>
    </div>
  </div>

  <div class="share-actions">
    {#if canNativeShare}
      <Button variant="primary" fullWidth disabled={busy} onclick={handleNativeShare}>Share</Button>
    {/if}
    <Button
      variant={canNativeShare ? "secondary" : "primary"}
      fullWidth
      disabled={busy}
      onclick={handleDownloadPng}
    >
      Save image
    </Button>

    {#if statusMessage}
      <p class="status-msg" role="status" aria-live="polite">{statusMessage}</p>
    {/if}
    {#if errorMessage}
      <p class="error-msg" role="alert">{errorMessage}</p>
    {/if}
  </div>
</div>

<style>
  .share-layout {
    width: 100%;
    max-width: 310px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .share-stage {
    display: flex;
    justify-content: center;
  }

  .canvas-frame {
    width: 100%;
    max-width: clamp(180px, calc((100dvh - 290px) * 9 / 16), 310px);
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

  .share-actions {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .status-msg {
    margin: 0;
    font-size: 0.875rem;
    text-align: center;
    color: var(--qiyam);
  }

  .error-msg {
    margin: 0;
    font-size: 0.875rem;
    text-align: center;
    color: var(--crisis);
  }
</style>
