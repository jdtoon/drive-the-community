<script lang="ts">
import { Button, SurfaceCard } from "@final-third/ui";
import type { WatchCardItem } from "$lib/state/preview-mode.js";
import { AMEEN_WHISPER_AR, AMEEN_WHISPER_EN, formatRelativeAge } from "$lib/state/watch.js";

interface Props {
  card: WatchCardItem;
  now: Date;
  previewMode: boolean;
  ameenBusy: boolean;
  currentSent: boolean;
  rippleActive: boolean;
  offline: boolean;
  actionError: string;
  onSayAmeen: () => void;
  onNextCard: () => void;
  onOpenFlag: () => void;
}

let {
  card,
  now,
  previewMode,
  ameenBusy,
  currentSent,
  rippleActive,
  offline,
  actionError,
  onSayAmeen,
  onNextCard,
  onOpenFlag,
}: Props = $props();
</script>

<article class="deck-stage" data-dua-id={card.duaId}>
  <SurfaceCard tone="card" reticle padding="lg" as="div">
    <div class="dua-card">
      <blockquote class="dua-text">{card.text}</blockquote>

      <div class="card-footer">
        <span class="meta">
          {previewMode ? "Sample · " : ""}{card.cityLabel} · {formatRelativeAge(card.createdAt, now)}
        </span>
        <span class="meta">
          {card.ameenCount}
          {card.ameenCount === 1 ? "Ameen" : "Ameens"}
        </span>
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
      disabled={ameenBusy || (!previewMode && offline)}
      onclick={onSayAmeen}
    >
      {#if ameenBusy}
        Sending…
      {:else if currentSent}
        Ameen ✓
      {:else}
        Ameen
      {/if}
    </Button>

    <Button variant="secondary" fullWidth onclick={onNextCard}>Next</Button>

    <button type="button" class="flag-btn" onclick={onOpenFlag}>Report</button>
  </div>
</article>

<style>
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
  }

  .meta {
    font-size: 0.8125rem;
    font-variant-numeric: tabular-nums;
    color: var(--fg-muted);
  }

  .flag-btn {
    min-height: 44px;
    min-width: 44px;
    padding: 8px 12px;
    border-radius: var(--radius-button);
    align-self: center;
    border: 0;
    background-color: transparent;
    color: var(--fg-muted);
    font-size: 0.82rem;
    font-weight: 500;
    cursor: pointer;
  }

  .flag-btn:hover {
    color: var(--fg-primary);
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
    padding: 4px 0;
    border-radius: var(--radius-button);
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
</style>
