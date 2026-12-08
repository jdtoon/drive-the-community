<script lang="ts">
import { Badge, SurfaceCard } from "@final-third/ui";
</script>

<svelte:head>
  <title>Quiet Qiyam Mode — The Final Third</title>
</svelte:head>

<section class="stub-section">
  <SurfaceCard tone="card" reticle padding="lg" as="article">
    <div class="stub-card">
      <Badge tone="qiyam" mono>SCREEN 06 · NEXT MILESTONE (P5)</Badge>
      <h1 class="stub-title">Quiet Qiyam Companion</h1>
      <p class="stub-copy">
        OLED night prayer mode with curated Quran passages, Prophetic duas, and offline support is
        arriving in an upcoming milestone.
      </p>
      <a href="/" class="stub-back">← Back to Globe</a>
    </div>
  </SurfaceCard>
</section>

<style>
  .stub-section {
    max-width: 640px;
    width: 100%;
    margin: 0 auto;
  }

  .stub-card {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }

  .stub-title {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.56rem;
    font-weight: 400;
    color: var(--fg-primary);
  }

  .stub-copy {
    margin: 0;
    font-size: 0.9rem;
    color: var(--fg-secondary);
  }

  .stub-back {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 10px 16px;
    border-radius: var(--radius-button);
    background-color: var(--bg-subtle);
    border: 1px solid var(--border-interactive);
    color: var(--fg-primary);
    font-size: 0.875rem;
    font-weight: 600;
    text-decoration: none;
  }

  .stub-back:hover {
    border-color: var(--accent);
  }
</style>
