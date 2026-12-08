<script lang="ts">
  import "@final-third/design-tokens/fonts.css";
  import "@final-third/design-tokens/tokens.css";
  import type { Snippet } from "svelte";

  let { children }: { children: Snippet } = $props();
</script>

{@render children()}

<style>
  :global(html, body) {
    margin: 0;
    background: var(--ft-color-bg, canvas);
    color: var(--ft-color-text, canvastext);
    font-family: var(--ft-font-sans, system-ui, sans-serif);
  }
</style>
