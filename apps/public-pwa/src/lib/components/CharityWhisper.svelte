<script lang="ts">
import type { OptionalCharityCard } from "@final-third/rpc-types";

interface Props {
  card: OptionalCharityCard;
}

let { card }: Props = $props();
</script>

<aside class="charity-card" aria-label="Optional hidden charity">
  <div class="charity-copy">
    <span class="charity-eyebrow">OPTIONAL · LAUNCHGOOD</span>
    <p class="charity-title">{card.title}</p>
    <p class="charity-sub">{card.subtitle}</p>
  </div>
  <a class="charity-link" href={card.url} target="_blank" rel="noopener noreferrer">
    {card.campaignName} ↗
  </a>
</aside>

<style>
  .charity-card {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 12px 14px;
    border-radius: var(--radius-card);
    background-color: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
  }

  .charity-copy {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .charity-eyebrow {
    font-family: var(--font-mono);
    font-size: 0.64rem;
    letter-spacing: 0.12em;
    color: var(--fg-muted);
  }

  .charity-title {
    margin: 0;
    font-size: 0.9rem;
    font-weight: 500;
    color: var(--fg-primary);
  }

  .charity-sub {
    margin: 0;
    font-size: 0.78rem;
    color: var(--fg-secondary);
  }

  .charity-link {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 8px 14px;
    border-radius: var(--radius-button);
    border: 1px solid var(--border-interactive);
    background-color: var(--bg-subtle);
    color: var(--accent);
    font-size: 0.82rem;
    font-weight: 600;
    text-decoration: none;
  }

  .charity-link:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
</style>
