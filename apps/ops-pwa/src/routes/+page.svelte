<script lang="ts">
  import { SurfaceCard } from "@final-third/ui";
</script>

<svelte:head>
  <title>Final Third Ops</title>
</svelte:head>

<main class="shell">
  <SurfaceCard>
    <h1>Final Third Ops</h1>
    <p>Guardian console. Sign in through Cloudflare Access to continue.</p>
  </SurfaceCard>
</main>

<style>
  .shell {
    min-height: 100dvh;
    display: grid;
    place-items: center;
    padding: 1rem;
  }
</style>
