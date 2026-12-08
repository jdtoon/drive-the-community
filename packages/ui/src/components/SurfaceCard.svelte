<script lang="ts">
import type { Snippet } from "svelte";

export type SurfaceTone = "card" | "elevated" | "ops";
export type SurfacePadding = "sm" | "md" | "lg";

interface Props {
  tone?: SurfaceTone;
  reticle?: boolean;
  padding?: SurfacePadding;
  as?: "div" | "section" | "article";
  class?: string;
  children?: Snippet;
}

let {
  tone = "card",
  reticle = false,
  padding = "md",
  as = "div",
  class: className = "",
  children,
}: Props = $props();
</script>

<svelte:element
  this={as}
  class="ft-surface ft-surface--{tone} ft-surface--pad-{padding} {className}"
>
  {#if reticle}
    <span class="ft-reticle ft-reticle--tl" aria-hidden="true"></span>
    <span class="ft-reticle ft-reticle--tr" aria-hidden="true"></span>
    <span class="ft-reticle ft-reticle--bl" aria-hidden="true"></span>
    <span class="ft-reticle ft-reticle--br" aria-hidden="true"></span>
  {/if}
  {#if children}
    {@render children()}
  {/if}
</svelte:element>

<style>
  .ft-surface {
    position: relative;
    border-radius: var(--radius-card);
    border: 1px solid var(--border-subtle);
    color: var(--fg-primary);
    min-width: 0;
  }

  .ft-surface--card {
    background-color: var(--bg-card);
    box-shadow: inset 0 0 0 1px var(--border-inset);
  }

  .ft-surface--elevated {
    background-color: var(--bg-elevated);
  }

  .ft-surface--ops {
    background-color: var(--ops-surface);
    border-color: var(--border-interactive);
  }

  .ft-surface--pad-sm {
    padding: 12px;
  }

  .ft-surface--pad-md {
    padding: 16px;
  }

  .ft-surface--pad-lg {
    padding: 20px;
  }

  .ft-reticle {
    position: absolute;
    width: 9px;
    height: 9px;
    border-color: var(--reticle-copper);
    border-style: solid;
    border-width: 0;
    pointer-events: none;
  }

  .ft-reticle--tl {
    top: -1px;
    left: -1px;
    border-top-width: 1px;
    border-left-width: 1px;
  }

  .ft-reticle--tr {
    top: -1px;
    right: -1px;
    border-top-width: 1px;
    border-right-width: 1px;
  }

  .ft-reticle--bl {
    bottom: -1px;
    left: -1px;
    border-bottom-width: 1px;
    border-left-width: 1px;
  }

  .ft-reticle--br {
    bottom: -1px;
    right: -1px;
    border-bottom-width: 1px;
    border-right-width: 1px;
  }
</style>
