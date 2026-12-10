<script lang="ts">
import type { QiyamPassage } from "@final-third/rpc-types";
import { computeNightWindow } from "@final-third/solar-math";
import { Button, SurfaceCard } from "@final-third/ui";
import { onMount } from "svelte";
import CharityLink from "$lib/components/CharityLink.svelte";
import FajrArcPanel from "$lib/components/FajrArcPanel.svelte";
import { detectInitialCity } from "$lib/state/horizon.js";
import {
  computeFajrArcProgress,
  createBundledQiyamContent,
  fetchQiyamContent,
  type QiyamContentState,
  type QiyamTab,
} from "$lib/state/qiyam.js";
import { getShellStatusContext } from "$lib/state/shell-context.js";

const shellStatus = getShellStatusContext();

let activeTab = $state<QiyamTab>("quran");
let passageIndex = $state(0);
let content = $state<QiyamContentState>(createBundledQiyamContent());
let offline = $state(false);
let now = $state(new Date());
let timezone = $state("UTC");
let liveAnnouncement = $state("");

type AudioStatus = "idle" | "loading" | "playing" | "paused" | "error";
let audioStatus = $state<AudioStatus>("idle");
let audioEl: HTMLAudioElement | undefined = $state(undefined);

const city = $derived(detectInitialCity(timezone));
const nightWindow = $derived(computeNightWindow(city.lat, city.lon, now));
const fajrArc = $derived(computeFajrArcProgress(nightWindow, timezone, now));

const activePassages = $derived<readonly QiyamPassage[]>(
  activeTab === "quran" ? content.quranPassages : content.propheticDuas,
);
const currentPassage = $derived<QiyamPassage>(
  activePassages[passageIndex] ?? activePassages[0] ?? createBundledQiyamContent().quranPassages[0],
);
const hasAudio = $derived(Boolean(currentPassage?.audioUrl) && !offline);

function stopAudio(): void {
  if (audioEl) {
    audioEl.pause();
    audioEl.currentTime = 0;
  }
  audioStatus = "idle";
}

function selectTab(nextTab: QiyamTab): void {
  if (activeTab === nextTab) return;
  stopAudio();
  activeTab = nextTab;
  passageIndex = 0;
  liveAnnouncement =
    nextTab === "quran" ? "Quran" : "Duas";
}

function handleTabKeydown(event: KeyboardEvent): void {
  if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
    event.preventDefault();
    selectTab(activeTab === "quran" ? "prophetic_duas" : "quran");
  }
}

function stepPassage(delta: number): void {
  const total = activePassages.length;
  if (total <= 1) return;
  stopAudio();
  passageIndex = (passageIndex + delta + total) % total;
  const next = activePassages[passageIndex];
  if (next) {
    liveAnnouncement = `${next.sourceLabel}, ${passageIndex + 1} of ${total}`;
  }
}

async function toggleAudio(): Promise<void> {
  if (!audioEl || !currentPassage?.audioUrl || offline) return;

  if (audioStatus === "playing") {
    audioEl.pause();
    audioStatus = "paused";
    liveAnnouncement = "Audio paused.";
    return;
  }

  audioStatus = "loading";
  try {
    await audioEl.play();
    audioStatus = "playing";
    liveAnnouncement = `Playing ${currentPassage.sourceLabel}.`;
  } catch {
    audioStatus = "error";
    liveAnnouncement = "Audio is not available.";
  }
}

async function loadContent(): Promise<void> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    content = createBundledQiyamContent();
    return;
  }
  content = await fetchQiyamContent(fetch);
}

onMount(() => {
  timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  offline = typeof navigator !== "undefined" ? !navigator.onLine : false;

  if (shellStatus) {
    shellStatus.offline = offline;
  }

  void loadContent();

  // Quiet minute-granularity clock update (no jarring ticking seconds).
  const minuteTimer = window.setInterval(() => {
    now = new Date();
  }, 60_000);

  const syncOnline = () => {
    offline = !navigator.onLine;
    if (shellStatus) shellStatus.offline = offline;
    if (offline) {
      stopAudio();
    } else {
      void loadContent();
    }
  };
  window.addEventListener("online", syncOnline);
  window.addEventListener("offline", syncOnline);

  return () => {
    window.clearInterval(minuteTimer);
    window.removeEventListener("online", syncOnline);
    window.removeEventListener("offline", syncOnline);
    stopAudio();
  };
});
</script>

<svelte:head>
  <title>Qiyam — Thuluth</title>
</svelte:head>

<div class="qiyam-layout">
  <h1 class="sr-only">Qiyam</h1>

  <FajrArcPanel arc={fajrArc} cityName={city.name} />

  <div class="qiyam-tabs" role="tablist" aria-label="Quran or duas">
    <button
      type="button"
      role="tab"
      id="tab-quran"
      aria-selected={activeTab === "quran"}
      aria-controls="panel-qiyam"
      class="qiyam-tab {activeTab === 'quran' ? 'qiyam-tab--active' : ''}"
      onclick={() => selectTab("quran")}
      onkeydown={handleTabKeydown}
    >
      Quran
    </button>
    <button
      type="button"
      role="tab"
      id="tab-prophetic"
      aria-selected={activeTab === "prophetic_duas"}
      aria-controls="panel-qiyam"
      class="qiyam-tab {activeTab === 'prophetic_duas' ? 'qiyam-tab--active' : ''}"
      onclick={() => selectTab("prophetic_duas")}
      onkeydown={handleTabKeydown}
    >
      Duas
    </button>
  </div>

  <div
    id="panel-qiyam"
    role="tabpanel"
    aria-labelledby={activeTab === "quran" ? "tab-quran" : "tab-prophetic"}
  >
    <SurfaceCard tone="card" reticle padding="lg" as="article">
      <div class="passage-card">
        <div class="passage-head">
          <div class="passage-source">
            <span class="passage-eyebrow">{currentPassage.sourceLabel}</span>
            <span class="passage-counter">
              {passageIndex + 1} / {activePassages.length}
            </span>
          </div>

          {#if activeTab === "quran"}
            {#if hasAudio}
              <button
                type="button"
                class="audio-btn"
                onclick={toggleAudio}
                aria-pressed={audioStatus === "playing"}
                disabled={audioStatus === "loading"}
              >
                {#if audioStatus === "loading"}
                  Loading…
                {:else if audioStatus === "playing"}
                  Pause
                {:else if audioStatus === "error"}
                  Try again
                {:else}
                  Listen
                {/if}
              </button>
            {/if}
          {/if}
        </div>

        {#if currentPassage.audioUrl}
          <audio
            bind:this={audioEl}
            src={currentPassage.audioUrl}
            preload="none"
            onended={() => {
              audioStatus = "idle";
              liveAnnouncement = "Recitation finished.";
            }}
            onerror={() => {
              audioStatus = "error";
            }}
          ></audio>
        {/if}

        <p class="passage-arabic" lang="ar" dir="rtl">
          {currentPassage.arabicText}
        </p>

        <p class="passage-translation">
          {currentPassage.translation}
        </p>

        {#if currentPassage.transliteration}
          <p class="passage-translit">{currentPassage.transliteration}</p>
        {/if}

        <div class="passage-nav">
          <Button variant="secondary" onclick={() => stepPassage(-1)}>Previous</Button>
          <Button variant="secondary" onclick={() => stepPassage(1)}>Next</Button>
        </div>

        {#if activeTab === "prophetic_duas"}
          <p class="passage-meta">{currentPassage.attribution}</p>
        {:else if !content.offlineFallback}
          <p class="passage-meta">Quran Foundation</p>
        {/if}
      </div>
    </SurfaceCard>
  </div>

  {#if content.charityCard && !offline}
    <CharityLink card={content.charityCard} />
  {/if}

  <a href="/share" class="share-link">Share</a>

  <p class="sr-only" aria-live="polite">{liveAnnouncement}</p>
</div>

<style>
  .qiyam-layout {
    width: 100%;
    max-width: 640px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .qiyam-tabs {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  .qiyam-tab {
    min-height: 44px;
    padding: 8px 10px;
    border: 0;
    border-bottom: 1px solid var(--border-subtle);
    background-color: transparent;
    color: var(--fg-secondary);
    font-family: var(--font-sans);
    font-size: 0.84rem;
    font-weight: 500;
    cursor: pointer;
    transition:
      background-color var(--motion-duration-fast) var(--motion-ease),
      color var(--motion-duration-fast) var(--motion-ease),
      border-color var(--motion-duration-fast) var(--motion-ease);
  }

  .qiyam-tab--active {
    border-color: var(--accent);
    color: var(--accent);
    font-weight: 600;
  }

  .qiyam-tab:focus-visible,
  .audio-btn:focus-visible,
  .share-link:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  .passage-card {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .passage-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .passage-source {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .passage-eyebrow {
    font-size: 0.875rem;
    color: var(--accent);
  }

  .passage-counter {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 0.68rem;
    color: var(--fg-muted);
  }

  .audio-btn {
    min-height: 44px;
    padding: 8px 14px;
    border-radius: var(--radius-button);
    border: 1px solid var(--border-interactive);
    background-color: var(--bg-subtle);
    color: var(--fg-primary);
    font-family: var(--font-sans);
    font-size: 0.82rem;
    font-weight: 600;
    cursor: pointer;
  }

  .audio-btn:hover:not(:disabled) {
    border-color: var(--accent);
  }

  .passage-arabic {
    margin: 4px 0 0;
    font-family: var(--font-arabic);
    font-size: 1.42rem;
    line-height: 1.98;
    color: var(--fg-primary);
    text-align: right;
  }

  .passage-translation {
    margin: 0;
    font-size: 0.94rem;
    line-height: 1.62;
    color: var(--fg-secondary);
  }

  .passage-translit {
    margin: 0;
    font-size: 0.82rem;
    font-style: italic;
    color: var(--fg-muted);
  }

  .passage-nav {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    margin-top: 4px;
  }

  .passage-meta {
    margin: 0;
    font-size: 0.75rem;
    color: var(--fg-muted);
  }

  .share-link {
    align-self: center;
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 8px 12px;
    border-radius: var(--radius-button);
    color: var(--fg-secondary);
    font-size: 0.875rem;
    text-decoration: none;
  }

  .share-link:hover {
    color: var(--accent);
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }
</style>
