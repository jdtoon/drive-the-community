<script lang="ts">
  import "@final-third/design-tokens/fonts.css";
  import "@final-third/design-tokens/tokens.css";
  import type { Snippet } from "svelte";

  let { children }: { children: Snippet } = $props();
</script>

{@render children()}

<style>
  :global(*, *::before, *::after) {
    box-sizing: border-box;
  }

  :global(html, body) {
    margin: 0;
    padding: 0;
    max-width: 100%;
    overflow-x: hidden;
    background-color: var(--bg-canvas);
    color: var(--fg-primary);
    font-family: var(--font-sans);
    line-height: 1.5;
  }
</style>
