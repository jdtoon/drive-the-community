<script lang="ts">
import type { FlagReason, NightWatchCard } from "@final-third/rpc-types";
import { Badge, Button, SurfaceCard } from "@final-third/ui";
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
const deckPositionLabel = $derived(
  activeCards.length > 0
    ? `${previewMode ? "SAMPLE " : ""}CARD ${String(currentIndex + 1).padStart(2, "0")} / ${String(activeCards.length).padStart(2, "0")} · ONE AT A TIME`
    : "NIGHT WATCH · ONE AT A TIME",
);

async function loadDeck(): Promise<void> {
  if (previewMode) {
    loading = false;
    loadError = "";
    actionError = "";
    now = new Date();
    previewState = createInitialPreviewWatchState(now);
    currentIndex = 0;
    liveAnnouncement = `Preview Mode: showing sample card 1 of ${previewState.cards.length}.`;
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
    liveAnnouncement = `Showing card 1 of ${cards.length}.`;
  }
}

$effect(() => {
  if (!mounted) return;
  const isPreview = previewMode;
  if (shellStatus) {
    shellStatus.modeBadge = isPreview ? "PREVIEW 3 AM WATCH" : "NIGHT WATCH";
    shellStatus.modeTone = isPreview ? "accent" : "qiyam";
  }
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
    liveAnnouncement = `Sample Ameen ripple — ${AMEEN_WHISPER_EN} ${AMEEN_WHISPER_AR}`;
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
  liveAnnouncement = `Ameen sent — ${AMEEN_WHISPER_EN} ${AMEEN_WHISPER_AR}`;
}

function handleNextCard(): void {
  actionError = "";
  rippleActive = false;
  if (currentIndex + 1 < activeCards.length) {
    currentIndex += 1;
    liveAnnouncement = `Showing card ${currentIndex + 1} of ${activeCards.length}.`;
  } else if (previewMode) {
    previewState = { ...previewState, cards: [] };
    currentIndex = 0;
    liveAnnouncement = "You have prayed through every sample card in this preview watch.";
  } else {
    cards = [];
    currentIndex = 0;
    liveAnnouncement = "You have prayed through every active card in this watch.";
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
    liveAnnouncement = "Sample card dismissed locally (Preview Mode never writes to live shards).";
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
      ? `Report submitted. Showing card ${currentIndex + 1} of ${remaining.length}.`
      : "Report submitted. You have prayed through every active card in this watch.";
}
</script>

<svelte:head>
  <title>Night Watch Ameen Deck — The Final Third</title>
</svelte:head>

<section class="watch-page" aria-label="Night Watch Single-Card Ameen Deck">
  <header class="context-bar">
    <span class="context-label">{deckPositionLabel}</span>
    <span class="context-meta">{previewMode ? "Simulated · Zero DB writes" : "Zero feeds"}</span>
  </header>

  {#if offline && !previewMode}
    <div class="offline-banner" role="status">
      <Badge tone="guidance" mono>OFFLINE</Badge>
      <span>You are offline. Saying Ameen and refreshing cards will resume when reconnected.</span>
    </div>
  {/if}

  {#if loading}
    <SurfaceCard tone="card" reticle padding="lg" as="article">
      <div class="skeleton-card" aria-busy="true" aria-label="Loading Night Watch card">
        <div class="skeleton-line short"></div>
        <div class="skeleton-line tall"></div>
        <div class="skeleton-line medium"></div>
      </div>
    </SurfaceCard>
  {:else if loadError && activeCards.length === 0}
    <SurfaceCard tone="card" reticle padding="lg" as="article">
      <div class="state-card">
        <Badge tone="guidance" mono>NIGHT WATCH · CONNECTION PAUSED</Badge>
        <h1 class="state-title">The watch could not be reached.</h1>
        <p class="state-copy">{loadError}</p>
        <div class="state-actions">
          <Button variant="primary" onclick={loadDeck}>Try Again</Button>
          <a class="nav-link" href="/qiyam">Quiet Qiyam</a>
        </div>
      </div>
    </SurfaceCard>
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
    <SurfaceCard tone="card" reticle padding="lg" as="article">
      <div class="state-card">
        <Badge tone="qiyam" mono>ALL CAUGHT UP</Badge>
        <h1 class="state-title">You have prayed through every active card in this watch.</h1>
        <p class="state-copy">
          Sit in Quiet Qiyam or return a little later as new duas rise into the Final Third.
        </p>
        <div class="state-actions">
          <a class="primary-link" href="/qiyam">Enter Quiet Qiyam</a>
          <Button variant="secondary" onclick={loadDeck}>Refresh Watch</Button>
          <a class="nav-link" href="/compose">Send a Private Dua</a>
        </div>
      </div>
    </SurfaceCard>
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

  .context-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
    font-family: var(--font-mono);
    font-size: 0.72rem;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--fg-muted);
  }

  .offline-banner {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
    padding: 10px 12px;
    border-radius: var(--radius-card);
    border: 1px solid var(--border-subtle);
    background-color: var(--bg-elevated);
    font-size: 0.84rem;
    color: var(--fg-secondary);
  }

  .nav-link,
  .primary-link {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    padding: 10px 14px;
    border-radius: var(--radius-button);
    font-size: 0.875rem;
    font-weight: 600;
    text-decoration: none;
    text-align: center;
  }

  .nav-link {
    border: 1px solid var(--border-interactive);
    background-color: var(--bg-subtle);
    color: var(--fg-primary);
  }

  .nav-link:hover {
    border-color: var(--accent);
  }

  .primary-link {
    border: 1px solid var(--accent);
    background-color: var(--accent);
    color: var(--on-accent);
  }

  .state-card {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }

  .state-title {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.56rem;
    font-weight: 400;
    line-height: 1.2;
    color: var(--fg-primary);
  }

  .state-copy {
    margin: 0;
    font-size: 0.9rem;
    line-height: 1.55;
    color: var(--fg-secondary);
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
