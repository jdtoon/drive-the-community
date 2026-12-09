<script lang="ts">
import { Badge, Button, CategoryChip, SurfaceCard } from "@final-third/ui";
import { CATEGORY_LABELS } from "$lib/state/composer.js";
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
      <div class="card-head">
        <div class="card-chips">
          <CategoryChip label={CATEGORY_LABELS[card.category]} selected={false} />
          {#if previewMode}
            <Badge tone="accent" mono>Sample</Badge>
          {/if}
        </div>
        <span class="card-origin">
          {card.cityLabel} · {formatRelativeAge(card.createdAt, now)}
        </span>
      </div>

      <p class="invocation" lang="ar" dir="rtl">يَا رَبّ</p>

      <blockquote class="dua-text">{card.text}</blockquote>

      <div class="card-footer">
        <span class="ameen-tally">
          <span class="tally-dot" aria-hidden="true">●</span>
          <span>
            {card.ameenCount}
            {card.ameenCount === 1 ? "quiet Ameen" : "quiet Ameens"} tonight
          </span>
        </span>

        <button
          type="button"
          class="flag-btn"
          onclick={onOpenFlag}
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
      disabled={ameenBusy || (!previewMode && offline)}
      onclick={onSayAmeen}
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
      <Button variant="secondary" fullWidth onclick={onNextCard}>
        Next Quiet Dua →
      </Button>
      <a class="nav-link" href="/qiyam">Quiet Qiyam</a>
    </div>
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

  .card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
  }

  .card-chips {
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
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
    transition:
      border-color var(--motion-duration-fast) var(--motion-ease),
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

  .nav-link {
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
    border: 1px solid var(--border-interactive);
    background-color: var(--bg-subtle);
    color: var(--fg-primary);
  }

  .nav-link:hover {
    border-color: var(--accent);
  }
</style>
