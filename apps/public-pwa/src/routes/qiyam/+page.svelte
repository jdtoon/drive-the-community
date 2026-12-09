<script lang="ts">
import type { QiyamPassage } from "@final-third/rpc-types";
import { computeNightWindow } from "@final-third/solar-math";
import { Badge, Button, SurfaceCard } from "@final-third/ui";
import { onMount } from "svelte";
import CharityWhisper from "$lib/components/CharityWhisper.svelte";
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
let loading = $state(true);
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

const sourceBadgeLabel = $derived.by(() => {
  if (offline || content.offlineFallback) {
    return "Bundled Offline Passages · Read-Only";
  }
  if (content.source === "live") {
    return "Quran Foundation · Read-Only · Live";
  }
  return "Quran Foundation · Read-Only · Offline Cached";
});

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
    nextTab === "quran" ? "Showing Night Verses tab." : "Showing Prophetic Night Duas tab.";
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
    liveAnnouncement = `Showing ${next.sourceLabel} (${passageIndex + 1} of ${total}).`;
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
    liveAnnouncement = "Audio unavailable — continuing in silent reading.";
  }
}

async function loadContent(): Promise<void> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    content = createBundledQiyamContent();
    loading = false;
    return;
  }
  loading = true;
  content = await fetchQiyamContent(fetch);
  loading = false;
}

onMount(() => {
  timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  offline = typeof navigator !== "undefined" ? !navigator.onLine : false;

  if (shellStatus) {
    shellStatus.modeBadge = "OLED NIGHT";
    shellStatus.modeTone = "qiyam";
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
  <title>Quiet Qiyam Companion — The Final Third</title>
</svelte:head>

<div class="qiyam-layout">
  <header class="qiyam-header">
    <div class="qiyam-heading-row">
      <h1 class="qiyam-title">Quiet Qiyam</h1>
      <div class="qiyam-badges">
        <Badge tone="qiyam" mono>OLED NIGHT</Badge>
        {#if offline || content.offlineFallback}
          <Badge tone="guidance" mono>OFFLINE READY</Badge>
        {/if}
      </div>
    </div>

    {#if offline || content.offlineFallback}
      <p class="offline-banner" role="status">
        Offline — using saved night verses
      </p>
    {/if}
  </header>

  <FajrArcPanel arc={fajrArc} cityName={city.name} />

  <div class="qiyam-tabs" role="tablist" aria-label="Quiet Qiyam reading sections">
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
      Night Verses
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
      Prophetic Night Duas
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
              {String(passageIndex + 1).padStart(2, "0")} / {String(activePassages.length).padStart(2, "0")}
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
                  Loading audio…
                {:else if audioStatus === "playing"}
                  ❚❚ Pause
                {:else if audioStatus === "error"}
                  Silent Reading
                {:else}
                  ▶ Listen
                {/if}
              </button>
            {:else}
              <span class="silent-pill">Silent Reading</span>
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
          <Button variant="secondary" onclick={() => stepPassage(-1)}>← Previous</Button>
          <Button variant="secondary" onclick={() => stepPassage(1)}>Next →</Button>
        </div>

        <footer class="passage-meta">
          <span>{currentPassage.attribution}</span>
          <span>{loading ? "Checking saved cache…" : sourceBadgeLabel}</span>
        </footer>
      </div>
    </SurfaceCard>
  </div>

  {#if content.charityCard && !offline}
    <CharityWhisper card={content.charityCard} />
  {/if}

  <div class="qiyam-footer-actions">
    <a href="/share" class="share-link-btn">Share Zero-PII Night Card</a>
    <a href="/watch" class="watch-link-btn">Return to Night Watch</a>
  </div>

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

  .qiyam-header {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .qiyam-heading-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .qiyam-title {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.62rem;
    font-weight: 400;
    line-height: 1.18;
    color: var(--fg-primary);
  }

  .qiyam-badges {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .offline-banner {
    margin: 0;
    padding: 8px 12px;
    border-radius: var(--radius-input);
    background-color: var(--bg-subtle);
    border: 1px solid var(--guidance);
    color: var(--guidance);
    font-family: var(--font-mono);
    font-size: 0.72rem;
    letter-spacing: 0.04em;
  }

  .qiyam-tabs {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    padding: 4px;
    border-radius: var(--radius-card);
    background-color: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
  }

  .qiyam-tab {
    min-height: 44px;
    padding: 8px 10px;
    border-radius: var(--radius-button);
    border: 1px solid transparent;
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
    background-color: var(--bg-card);
    border-color: var(--border-interactive);
    color: var(--accent);
    font-weight: 600;
  }

  .qiyam-tab:focus-visible,
  .audio-btn:focus-visible,
  .charity-link:focus-visible,
  .share-link-btn:focus-visible,
  .watch-link-btn:focus-visible {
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
    font-family: var(--font-mono);
    font-size: 0.72rem;
    letter-spacing: 0.12em;
    text-transform: uppercase;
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

  .silent-pill {
    display: inline-flex;
    align-items: center;
    min-height: 32px;
    padding: 4px 10px;
    border-radius: var(--radius-chip);
    background-color: var(--bg-subtle);
    border: 1px solid var(--border-subtle);
    font-family: var(--font-mono);
    font-size: 0.66rem;
    letter-spacing: 0.08em;
    color: var(--fg-muted);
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
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 6px;
    padding-top: 10px;
    border-top: 1px solid var(--border-subtle);
    font-family: var(--font-mono);
    font-size: 0.66rem;
    color: var(--fg-muted);
  }

  .qiyam-footer-actions {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  .share-link-btn,
  .watch-link-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    padding: 10px 12px;
    border-radius: var(--radius-button);
    border: 1px solid var(--border-interactive);
    background-color: var(--bg-subtle);
    color: var(--fg-primary);
    font-size: 0.82rem;
    font-weight: 600;
    text-decoration: none;
    text-align: center;
  }

  .share-link-btn {
    background-color: var(--accent);
    border-color: var(--accent);
    color: var(--on-accent);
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
