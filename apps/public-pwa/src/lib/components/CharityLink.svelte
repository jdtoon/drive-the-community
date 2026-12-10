<script lang="ts">
import type { OptionalCharityCard } from "@final-third/rpc-types";

interface Props {
  card: OptionalCharityCard;
}

let { card }: Props = $props();
</script>

<a class="charity-link" href={card.url} target="_blank" rel="noopener noreferrer">
  Give on LaunchGood ↗
</a>

<style>
  .charity-link {
    align-self: center;
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 8px 12px;
    border-radius: var(--radius-button);
    color: var(--accent);
    font-size: 0.875rem;
    text-decoration: none;
  }

  .charity-link:hover {
    text-decoration: underline;
  }

  .charity-link:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
</style>
