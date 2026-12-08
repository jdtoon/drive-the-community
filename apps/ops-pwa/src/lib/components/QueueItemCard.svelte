<script lang="ts">
import type { ModerationResolution, ReviewQueueItem } from "@final-third/rpc-types";
import { Badge, Button, SurfaceCard } from "@final-third/ui";

interface Props {
  item: ReviewQueueItem;
  isAuditor: boolean;
  ondecide: (item: ReviewQueueItem, resolution: ModerationResolution) => void;
}

let { item, isAuditor, ondecide }: Props = $props();
</script>

<SurfaceCard tone="card" reticle={true} padding="md" as="article">
  <div class="queue-card">
    <header class="queue-card__head">
      <div class="queue-card__badges">
        <Badge tone="ops" mono>{item.shard}</Badge>
        <Badge tone={item.triggerSource === "ai_flagged" ? "guidance" : "crisis"} mono>
          {item.triggerSource === "ai_flagged" ? "AI Flagged" : "User Report"}
        </Badge>
        <Badge tone="neutral">{item.category}</Badge>
      </div>
      <time class="queue-card__time" datetime={item.createdAt}>{item.createdAt}</time>
    </header>

    <p class="queue-card__text">{item.text}</p>

    <dl class="queue-card__meta">
      <div class="meta-pair">
        <dt>Reason</dt>
        <dd>{item.reasonCode}</dd>
      </div>
      <div class="meta-pair">
        <dt>Rule / Model</dt>
        <dd>{item.ruleOrModelVersion}</dd>
      </div>
      <div class="meta-pair">
        <dt>SHA-256</dt>
        <dd class="mono-wrap">{item.textSha256.slice(0, 16)}…</dd>
      </div>
    </dl>

    <footer class="queue-card__actions">
      <Button variant="primary" disabled={isAuditor} onclick={() => ondecide(item, "approve")}>
        Approve to Night Watch
      </Button>
      <Button variant="secondary" disabled={isAuditor} onclick={() => ondecide(item, "remove")}>
        Remove &amp; Scrub
      </Button>
      <Button
        variant="danger"
        disabled={isAuditor}
        onclick={() => ondecide(item, "confirm_crisis_hold")}
      >
        Confirm Crisis Hold
      </Button>
    </footer>
  </div>
</SurfaceCard>

<style>
  .queue-card {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .queue-card__head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .queue-card__badges {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
  }

  .queue-card__time {
    font-family: var(--font-mono);
    font-size: 0.72rem;
    color: var(--fg-muted);
    overflow-wrap: anywhere;
  }

  .queue-card__text {
    margin: 0;
    padding: 12px;
    border-radius: var(--radius-input);
    border: 1px solid var(--border-subtle);
    background-color: var(--bg-elevated);
    font-family: var(--font-display);
    font-size: 1.18rem;
    line-height: 1.45;
    color: var(--fg-primary);
    overflow-wrap: anywhere;
  }

  .queue-card__meta {
    margin: 0;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
  }

  .meta-pair {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .meta-pair dt {
    font-family: var(--font-mono);
    font-size: 0.68rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--fg-muted);
  }

  .meta-pair dd {
    margin: 0;
    font-size: 0.84rem;
    color: var(--fg-secondary);
    overflow-wrap: anywhere;
  }

  .mono-wrap {
    font-family: var(--font-mono);
    font-size: 0.78rem;
  }

  .queue-card__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  @media (max-width: 640px) {
    .queue-card__meta {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
