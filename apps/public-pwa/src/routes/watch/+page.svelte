<script lang="ts">
import type { FlagReason, NightWatchCard } from "@final-third/rpc-types";
import { Button, SurfaceCard } from "@final-third/ui";
import { onMount, untrack } from "svelte";
import FlagModal from "$lib/components/FlagModal.svelte";
import WatchDuaCard from "$lib/components/WatchDuaCard.svelte";
import { detectInitialCity } from "$lib/state/horizon.js";
import {
  createInitialPreviewWatchState,
  dismissPreviewCard,
  type PreviewWatchState,
  recordPreviewAmeen,
  type WatchCardItem,
} from "$lib/state/preview-mode.js";
import { getShellStatusContext } from "$lib/state/shell-context.js";
import {
  AMEEN_WHISPER_AR,
  AMEEN_WHISPER_EN,
  fetchWatchDeck,
  sendAmeen,
  sendFlag,
  shardForLon,
} from "$lib/state/watch.js";
import { getDeviceStorage, getOrCreateWatcherSessionId } from "$lib/storage/receipts.js";

const shellStatus = getShellStatusContext();
const previewMode = $derived(shellStatus?.previewMode ?? false);
const defaultCity = detectInitialCity(
  typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC",
);
const activeShard = shardForLon(defaultCity.lon);

let previewState = $state<PreviewWatchState>(createInitialPreviewWatchState(new Date()));
let cards = $state<NightWatchCard[]>([]);
let currentIndex = $state(0);
let loading = $state(true);
let loadError = $state("");
let offline = $state(false);
let ameenBusy = $state(false);
let ameenSentForCard = $state<Record<string, boolean>>({});
let rippleActive = $state(false);
let actionError = $state("");
let liveAnnouncement = $state("");

let flagOpen = $state(false);
let flagBusy = $state(false);
let flagError = $state("");

let deviceSessionId = $state("");
let now = $state(new Date());
let mounted = $state(false);

const activeCards = $derived<readonly WatchCardItem[]>(previewMode ? previewState.cards : cards);
const currentCard = $derived(activeCards[currentIndex] ?? null);
const currentSent = $derived(
  currentCard
    ? Boolean(
        previewMode
          ? previewState.ameenSentIds[currentCard.duaId]
          : ameenSentForCard[currentCard.duaId],
      )
    : false,
);
async function loadDeck(): Promise<void> {
  if (previewMode) {
    loading = false;
    loadError = "";
    actionError = "";
    now = new Date();
    previewState = createInitialPreviewWatchState(now);
    currentIndex = 0;
    liveAnnouncement = `Sample dua 1 of ${previewState.cards.length}.`;
    return;
  }
  loading = true;
  loadError = "";
  actionError = "";
  now = new Date();
  const outcome = await fetchWatchDeck(fetch, activeShard);
  loading = false;
  if (outcome.kind === "error") {
    loadError = outcome.message;
    return;
  }
  cards = [...outcome.items];
  currentIndex = 0;
  if (cards.length > 0) {
    liveAnnouncement = `Dua 1 of ${cards.length}.`;
  }
}

$effect(() => {
  if (!mounted) return;
  void previewMode;
  untrack(() => {
    void loadDeck();
  });
});

onMount(() => {
  deviceSessionId = getOrCreateWatcherSessionId(getDeviceStorage());
  offline = typeof navigator !== "undefined" ? !navigator.onLine : false;
  if (shellStatus) {
    shellStatus.offline = offline;
  }
  mounted = true;

  const syncOnline = () => {
    offline = !navigator.onLine;
    if (shellStatus) shellStatus.offline = offline;
  };
  window.addEventListener("online", syncOnline);
  window.addEventListener("offline", syncOnline);

  return () => {
    window.removeEventListener("online", syncOnline);
    window.removeEventListener("offline", syncOnline);
  };
});

async function handleSayAmeen(): Promise<void> {
  if (!currentCard || ameenBusy) return;
  if (previewMode) {
    const result = recordPreviewAmeen(previewState, currentCard.duaId, defaultCity, new Date());
    previewState = result.nextState;
    rippleActive = false;
    queueMicrotask(() => {
      rippleActive = true;
    });
    liveAnnouncement = `Ameen. ${AMEEN_WHISPER_EN} ${AMEEN_WHISPER_AR}`;
    return;
  }
  if (offline) return;
  ameenBusy = true;
  actionError = "";

  const targetId = currentCard.duaId;
  const outcome = await sendAmeen(
    fetch,
    targetId,
    deviceSessionId,
    defaultCity !== undefined
      ? { cityLabel: defaultCity.name, lat: defaultCity.lat, lon: defaultCity.lon }
      : undefined,
  );
  ameenBusy = false;

  if (outcome.kind === "error") {
    actionError = outcome.message;
    return;
  }

  cards = cards.map((card) =>
    card.duaId === targetId ? { ...card, ameenCount: outcome.ameenCount } : card,
  );
  ameenSentForCard = { ...ameenSentForCard, [targetId]: true };
  rippleActive = false;
  queueMicrotask(() => {
    rippleActive = true;
  });
  liveAnnouncement = `Ameen sent. ${AMEEN_WHISPER_EN} ${AMEEN_WHISPER_AR}`;
}

function handleNextCard(): void {
  actionError = "";
  rippleActive = false;
  if (currentIndex + 1 < activeCards.length) {
    currentIndex += 1;
    liveAnnouncement = `Dua ${currentIndex + 1} of ${activeCards.length}.`;
  } else if (previewMode) {
    previewState = { ...previewState, cards: [] };
    currentIndex = 0;
    liveAnnouncement = "No more duas right now.";
  } else {
    cards = [];
    currentIndex = 0;
    liveAnnouncement = "No more duas right now.";
  }
}

async function handleFlagSubmit(reason: FlagReason): Promise<void> {
  if (!currentCard || flagBusy) return;
  const flaggedId = currentCard.duaId;
  if (previewMode) {
    flagOpen = false;
    previewState = dismissPreviewCard(previewState, flaggedId);
    if (currentIndex >= previewState.cards.length) {
      currentIndex = Math.max(0, previewState.cards.length - 1);
    }
    rippleActive = false;
    liveAnnouncement = "Sample dua removed.";
    return;
  }
  flagBusy = true;
  flagError = "";
  const outcome = await sendFlag(fetch, flaggedId, reason);
  flagBusy = false;

  if (outcome.kind === "error") {
    flagError = outcome.message;
    return;
  }

  flagOpen = false;
  const remaining = cards.filter((card) => card.duaId !== flaggedId);
  cards = remaining;
  if (currentIndex >= remaining.length) {
    currentIndex = Math.max(0, remaining.length - 1);
  }
  rippleActive = false;
  liveAnnouncement =
    remaining.length > 0
      ? `Report sent. Dua ${currentIndex + 1} of ${remaining.length}.`
      : "Report sent. No more duas right now.";
}
</script>

<svelte:head>
  <title>Ameen — Thuluth</title>
</svelte:head>

<section class="watch-page" aria-label="Duas from others">
  {#if loading}
    <SurfaceCard tone="card" reticle padding="lg" as="article">
      <div class="skeleton-card" aria-busy="true" aria-label="Loading">
        <div class="skeleton-line short"></div>
        <div class="skeleton-line tall"></div>
        <div class="skeleton-line medium"></div>
      </div>
    </SurfaceCard>
  {:else if loadError && activeCards.length === 0}
    <div class="state-card">
      <h1 class="state-title">{loadError}</h1>
      <Button variant="primary" onclick={loadDeck}>Try again</Button>
    </div>
  {:else if currentCard}
    <WatchDuaCard
      card={currentCard}
      {now}
      {previewMode}
      {ameenBusy}
      {currentSent}
      {rippleActive}
      {offline}
      {actionError}
      onSayAmeen={handleSayAmeen}
      onNextCard={handleNextCard}
      onOpenFlag={() => {
        flagError = "";
        flagOpen = true;
      }}
    />
  {:else}
    <div class="state-card">
      <h1 class="state-title">No more duas right now.</h1>
      <div class="state-actions">
        <a class="primary-link" href="/compose">Make dua</a>
        <Button variant="secondary" onclick={loadDeck}>Refresh</Button>
      </div>
    </div>
  {/if}

  <p class="sr-only" aria-live="polite">{liveAnnouncement}</p>
</section>

<FlagModal
  open={flagOpen}
  busy={flagBusy}
  errorMessage={flagError}
  onClose={() => {
    flagOpen = false;
  }}
  onSubmit={handleFlagSubmit}
/>

<style>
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

  .watch-page {
    max-width: 640px;
    width: 100%;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .primary-link {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    padding: 10px 14px;
    border-radius: var(--radius-button);
    border: 1px solid var(--accent);
    background-color: var(--accent);
    color: var(--on-accent);
    font-size: 0.875rem;
    font-weight: 600;
    text-decoration: none;
  }

  .state-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
    padding: 48px 0;
    text-align: center;
  }

  .state-title {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.56rem;
    font-weight: 400;
    line-height: 1.2;
    color: var(--fg-primary);
  }

  .state-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    padding-top: 4px;
  }

  .skeleton-card {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .skeleton-line {
    height: 16px;
    border-radius: var(--radius-chip);
    background-color: var(--bg-subtle);
  }

  .skeleton-line.short {
    width: 38%;
  }

  .skeleton-line.tall {
    height: 76px;
    width: 100%;
  }

  .skeleton-line.medium {
    width: 62%;
  }
</style>
