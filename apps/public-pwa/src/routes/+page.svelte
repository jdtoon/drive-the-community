<script lang="ts">
  import { SurfaceCard } from "@final-third/ui";
</script>

<svelte:head>
  <title>The Final Third</title>
</svelte:head>

<main class="shell">
  <SurfaceCard>
    <h1>The Final Third</h1>
    <p>Stay awake with the world in the last third of the night.</p>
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
