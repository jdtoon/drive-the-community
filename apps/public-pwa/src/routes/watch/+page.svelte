<script lang="ts">
import type { FlagReason, NightWatchCard } from "@final-third/rpc-types";
import { Badge, Button, CategoryChip, SurfaceCard } from "@final-third/ui";
import { onMount } from "svelte";
import FlagModal from "$lib/components/FlagModal.svelte";
import { CATEGORY_LABELS } from "$lib/state/composer.js";
import { detectInitialCity } from "$lib/state/horizon.js";
import { getShellStatusContext } from "$lib/state/shell-context.js";
import {
  AMEEN_WHISPER_AR,
  AMEEN_WHISPER_EN,
  fetchWatchDeck,
  formatRelativeAge,
  sendAmeen,
  sendFlag,
  shardForLon,
} from "$lib/state/watch.js";
import { getDeviceStorage, getOrCreateWatcherSessionId } from "$lib/storage/receipts.js";

const shellStatus = getShellStatusContext();
const defaultCity = detectInitialCity(
  typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC",
);
const activeShard = shardForLon(defaultCity.lon);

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

const currentCard = $derived(cards[currentIndex] ?? null);
const currentSent = $derived(currentCard ? Boolean(ameenSentForCard[currentCard.duaId]) : false);
const deckPositionLabel = $derived(
  cards.length > 0
    ? `CARD ${String(currentIndex + 1).padStart(2, "0")} / ${String(cards.length).padStart(2, "0")} · ONE AT A TIME`
    : "NIGHT WATCH · ONE AT A TIME",
);

async function loadDeck(): Promise<void> {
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

onMount(() => {
  deviceSessionId = getOrCreateWatcherSessionId(getDeviceStorage());
  offline = typeof navigator !== "undefined" ? !navigator.onLine : false;
  if (shellStatus) {
    shellStatus.modeBadge = "NIGHT WATCH";
    shellStatus.modeTone = "qiyam";
    shellStatus.offline = offline;
  }

  const syncOnline = () => {
    offline = !navigator.onLine;
    if (shellStatus) shellStatus.offline = offline;
  };
  window.addEventListener("online", syncOnline);
  window.addEventListener("offline", syncOnline);

  void loadDeck();

  return () => {
    window.removeEventListener("online", syncOnline);
    window.removeEventListener("offline", syncOnline);
  };
});

async function handleSayAmeen(): Promise<void> {
  if (!currentCard || ameenBusy || offline) return;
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
  if (currentIndex + 1 < cards.length) {
    currentIndex += 1;
    liveAnnouncement = `Showing card ${currentIndex + 1} of ${cards.length}.`;
  } else {
    cards = [];
    currentIndex = 0;
    liveAnnouncement = "You have prayed through every active card in this watch.";
  }
}

async function handleFlagSubmit(reason: FlagReason): Promise<void> {
  if (!currentCard || flagBusy) return;
  flagBusy = true;
  flagError = "";
  const flaggedId = currentCard.duaId;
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
    <span class="context-meta">Zero feeds</span>
  </header>

  {#if offline}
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
  {:else if loadError && cards.length === 0}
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
    <article class="deck-stage" data-dua-id={currentCard.duaId}>
      <SurfaceCard tone="card" reticle padding="lg" as="div">
        <div class="dua-card">
          <div class="card-head">
            <CategoryChip label={CATEGORY_LABELS[currentCard.category]} selected={false} />
            <span class="card-origin">
              {currentCard.cityLabel} · {formatRelativeAge(currentCard.createdAt, now)}
            </span>
          </div>

          <p class="invocation" lang="ar" dir="rtl">يَا رَبّ</p>

          <blockquote class="dua-text">{currentCard.text}</blockquote>

          <div class="card-footer">
            <span class="ameen-tally">
              <span class="tally-dot" aria-hidden="true">●</span>
              <span>
                {currentCard.ameenCount}
                {currentCard.ameenCount === 1 ? "quiet Ameen" : "quiet Ameens"} tonight
              </span>
            </span>

            <button
              type="button"
              class="flag-btn"
              onclick={() => {
                flagError = "";
                flagOpen = true;
              }}
              aria-label="Flag this dua discreetly"
            >
              ⚑ Flag
            </button>
          </div>

          {#if currentSent}
            <div class="ameen-whisper" class:ripple={rippleActive}>
              <span class="whisper-en">{AMEEN_WHISPER_EN}</span>
              <span class="whisper-ar" lang="ar" dir="rtl">{AMEEN_WHISPER_AR}</span>
            </div>
          {/if}

          {#if actionError}
            <p class="action-error" role="alert">{actionError}</p>
          {/if}
        </div>
      </SurfaceCard>

      <div class="deck-actions">
        <Button
          variant="primary"
          fullWidth
          disabled={ameenBusy || offline}
          onclick={handleSayAmeen}
        >
          {#if ameenBusy}
            Sending Ameen…
          {:else if currentSent}
            Ameen Sent · Arc Rising ✦
          {:else}
            Say Ameen
          {/if}
        </Button>

        <div class="secondary-row">
          <Button variant="secondary" fullWidth onclick={handleNextCard}>
            Next Quiet Dua →
          </Button>
          <a class="nav-link" href="/qiyam">Quiet Qiyam</a>
        </div>
      </div>
    </article>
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

  .deck-stage {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .dua-card {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
  }

  .card-origin {
    font-family: var(--font-mono);
    font-size: 0.74rem;
    color: var(--fg-muted);
  }

  .invocation {
    margin: 0;
    font-family: var(--font-arabic);
    font-size: 1.25rem;
    color: var(--accent);
    line-height: 1.6;
  }

  .dua-text {
    margin: 0;
    font-family: var(--font-display);
    font-size: clamp(1.32rem, 3.8vw, 1.62rem);
    line-height: 1.48;
    color: var(--fg-primary);
    overflow-wrap: anywhere;
  }

  .card-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    padding-top: 10px;
    border-top: 1px solid var(--border-subtle);
  }

  .ameen-tally {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-family: var(--font-mono);
    font-size: 0.78rem;
    font-variant-numeric: tabular-nums;
    color: var(--fg-secondary);
  }

  .tally-dot {
    color: var(--qiyam);
    font-size: 0.65rem;
  }

  .flag-btn {
    min-height: 44px;
    min-width: 44px;
    padding: 8px 12px;
    border-radius: var(--radius-button);
    border: 1px solid var(--border-subtle);
    background-color: var(--bg-elevated);
    color: var(--fg-muted);
    font-size: 0.82rem;
    font-weight: 500;
    cursor: pointer;
    transition: border-color var(--motion-duration-fast) var(--motion-ease),
      color var(--motion-duration-fast) var(--motion-ease);
  }

  .flag-btn:hover {
    color: var(--fg-primary);
    border-color: var(--border-interactive);
  }

  .flag-btn:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  .ameen-whisper {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    padding: 10px 12px;
    border-radius: var(--radius-button);
    border: 1px solid var(--qiyam);
    background-color: var(--bg-elevated);
  }

  .ameen-whisper.ripple {
    animation: ameen-ring var(--motion-duration-base) var(--motion-ease);
  }

  @keyframes ameen-ring {
    0% {
      box-shadow: 0 0 0 0 var(--accent);
    }
    100% {
      box-shadow: 0 0 0 8px transparent;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .ameen-whisper.ripple {
      animation: none;
    }
  }

  .whisper-en {
    font-size: 0.86rem;
    color: var(--qiyam);
    font-weight: 500;
  }

  .whisper-ar {
    font-family: var(--font-arabic);
    font-size: 1.05rem;
    color: var(--fg-primary);
  }

  .action-error {
    margin: 0;
    font-size: 0.84rem;
    color: var(--crisis);
  }

  .deck-actions {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .secondary-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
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
