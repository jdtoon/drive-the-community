<script lang="ts">
import "@final-third/design-tokens/fonts.css";
import "@final-third/design-tokens/tokens.css";
import { page } from "$app/state";
import type { Snippet } from "svelte";
import PublicShell from "$lib/components/PublicShell.svelte";
import {
  createDefaultShellStatus,
  type PublicNavKey,
  setShellStatusContext,
} from "$lib/state/shell-context.js";

let { children }: { children: Snippet } = $props();

let shellStatus = $state(createDefaultShellStatus());
shellStatus.onExitPreview = () => {
  shellStatus.previewMode = false;
};
setShellStatusContext(shellStatus);

const activeNav = $derived.by((): PublicNavKey => {
  const path = page.url.pathname;
  if (path.startsWith("/watch")) return "watch";
  if (path.startsWith("/my-duas")) return "my-duas";
  if (path.startsWith("/qiyam")) return "qiyam";
  if (path.startsWith("/compose")) return "compose";
  return "globe";
});
</script>

<PublicShell {activeNav} status={shellStatus}>
  {@render children()}
</PublicShell>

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
