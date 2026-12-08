<script lang="ts">
import { Badge, SurfaceCard } from "@final-third/ui";
</script>

<svelte:head>
  <title>Private Dua Composer — The Final Third</title>
</svelte:head>

<section class="stub-section">
  <SurfaceCard tone="card" reticle padding="lg" as="article">
    <div class="stub-card">
      <Badge tone="accent" mono>SCREEN 03 · NEXT MILESTONE (P3)</Badge>
      <h1 class="stub-title">Private Dua Composer</h1>
      <p class="stub-copy">
        Accountless dua composition with Layer 1 &amp; Layer 2 AI Adab guidance and device-held
        receipts is arriving in the next milestone.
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
