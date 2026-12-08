<script lang="ts">
import type { Snippet } from "svelte";

export type BadgeTone = "neutral" | "accent" | "qiyam" | "guidance" | "crisis" | "ops";

interface Props {
  tone?: BadgeTone;
  mono?: boolean;
  class?: string;
  children?: Snippet;
}

let { tone = "neutral", mono = false, class: className = "", children }: Props = $props();
</script>

<span class="ft-badge ft-badge--{tone} {mono ? 'ft-badge--mono' : ''} {className}">
  {#if children}
    {@render children()}
  {/if}
</span>

<style>
  .ft-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 8px;
    border-radius: var(--radius-chip);
    border: 1px solid var(--border-subtle);
    font-family: var(--font-sans);
    font-size: 0.72rem;
    font-weight: 500;
    line-height: 1.2;
    letter-spacing: 0.02em;
    max-width: 100%;
  }

  .ft-badge--mono {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    font-size: 0.68rem;
  }

  .ft-badge--neutral {
    background-color: var(--bg-subtle);
    color: var(--fg-secondary);
    border-color: var(--border-subtle);
  }

  .ft-badge--accent {
    background-color: color-mix(in srgb, var(--accent) 14%, transparent);
    color: var(--accent);
    border-color: color-mix(in srgb, var(--accent) 42%, transparent);
  }

  .ft-badge--qiyam {
    background-color: color-mix(in srgb, var(--qiyam) 14%, transparent);
    color: var(--qiyam);
    border-color: color-mix(in srgb, var(--qiyam) 42%, transparent);
  }

  .ft-badge--guidance {
    background-color: color-mix(in srgb, var(--guidance) 14%, transparent);
    color: var(--guidance);
    border-color: color-mix(in srgb, var(--guidance) 42%, transparent);
  }

  .ft-badge--crisis {
    background-color: color-mix(in srgb, var(--crisis) 14%, transparent);
    color: var(--crisis);
    border-color: color-mix(in srgb, var(--crisis) 42%, transparent);
  }

  .ft-badge--ops {
    background-color: var(--ops-surface);
    color: var(--fg-primary);
    border-color: var(--border-interactive);
  }
</style>
