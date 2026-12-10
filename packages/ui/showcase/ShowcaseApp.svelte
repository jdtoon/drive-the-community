<script lang="ts">
import {
  AstrolabeArc,
  Badge,
  BottomSheet,
  Button,
  CategoryChip,
  ModalDialog,
  SurfaceCard,
  ToastRegion,
} from "../src";

const CATEGORIES = [
  "Healing",
  "Family",
  "Guidance",
  "Grief",
  "Gratitude",
  "Ummah",
  "Quiet Struggle",
] as const;

let selectedCategory = $state<string>("Healing");
let modalOpen = $state(false);
let sheetOpen = $state(false);
let loadingDemo = $state(false);
let toastMessage = $state<string | null>(null);
let toastTone = $state<"neutral" | "accent" | "qiyam" | "guidance" | "crisis">("accent");
let arcProgress = $state(0.68);
let reducedMotionOverride = $state(false);

function showToast(
  message: string,
  tone: "neutral" | "accent" | "qiyam" | "guidance" | "crisis" = "accent",
) {
  toastMessage = message;
  toastTone = tone;
}

function triggerLoadingDemo() {
  loadingDemo = true;
  showToast("Guardian checking gently…", "neutral");
  setTimeout(() => {
    loadingDemo = false;
    showToast("Ameen Sent · Arc Rising ✦", "qiyam");
  }, 350);
}
</script>

<main
  class="showcase-root"
  data-reduced-motion={reducedMotionOverride ? "true" : undefined}
>
  <header class="showcase-header">
    <div class="showcase-brand">
      <span class="showcase-eyebrow">DIRECTION B · D3 DESIGN SYSTEM</span>
      <div class="showcase-lockup">
        <h1 class="showcase-title">Thuluth</h1>
        <span class="showcase-arabic" lang="ar" dir="rtl">ثلث</span>
      </div>
      <p class="showcase-subtitle">
        Obsidian Moonstone &amp; Dawn Copper — self-hosted WOFF2 typography, zero raw hex in UI,
        and accessible Svelte 5 primitives.
      </p>
    </div>
    <div class="showcase-header-badges">
      <Badge tone="accent" mono>WCAG AAA / AA</Badge>
      <Badge tone="qiyam" mono>OFFLINE FONTS</Badge>
      <Button
        variant="ghost"
        onclick={() => {
          reducedMotionOverride = !reducedMotionOverride;
          showToast(
            reducedMotionOverride ? "Reduced motion enabled" : "Architectural motion active",
            "neutral",
          );
        }}
      >
        {reducedMotionOverride ? "Motion: 0ms" : "Motion: 320ms"}
      </Button>
    </div>
  </header>

  <div class="showcase-grid">
    <SurfaceCard tone="card" reticle padding="lg" class="showcase-card">
      <div class="card-head">
        <Badge tone="accent" mono>SURFACE CARD · RETICLE</Badge>
        <Badge tone="neutral" mono>02:34 – 04:51</Badge>
      </div>
      <h2 class="card-heading">Prayers are rising in the quiet dark right now.</h2>
      <p class="card-arabic" lang="ar" dir="rtl">
        وَلَكَ بِمِثْلٍ · يَا رَبّ
      </p>
      <p class="card-copy">
        Zero accounts · Coarse city only · Auto-expires in 48h.
      </p>
      <div class="button-stack">
        <Button variant="primary" fullWidth onclick={() => showToast("Comet arc rising toward Makkah", "accent")}>
          Send Into the Night
        </Button>
        <div class="button-row">
          <Button variant="secondary" fullWidth onclick={() => (sheetOpen = true)}>
            Open Horizon Sheet
          </Button>
          <Button variant="ghost" fullWidth loading={loadingDemo} onclick={triggerLoadingDemo}>
            {loadingDemo ? "Checking…" : "Say Ameen"}
          </Button>
        </div>
        <Button variant="danger" fullWidth onclick={() => (modalOpen = true)}>
          Open Focus-Trapped Modal
        </Button>
      </div>
    </SurfaceCard>

    <SurfaceCard tone="elevated" padding="lg" class="showcase-card">
      <div class="card-head">
        <Badge tone="qiyam" mono>ASTROLABE ARC</Badge>
        <Badge tone="guidance" mono>ADAB GUIDANCE</Badge>
      </div>
      <AstrolabeArc progress={arcProgress} countdown="01:38" label="UNTIL FAJR" sublabel="04:51" />
      <div class="button-row">
        <Button
          variant="secondary"
          fullWidth
          onclick={() => (arcProgress = Math.max(0.05, Number((arcProgress - 0.15).toFixed(2))))}
        >
          Earlier Night
        </Button>
        <Button
          variant="secondary"
          fullWidth
          onclick={() => (arcProgress = Math.min(1, Number((arcProgress + 0.15).toFixed(2))))}
        >
          Closer to Fajr
        </Button>
      </div>
    </SurfaceCard>

    <SurfaceCard tone="card" padding="lg" class="showcase-card">
      <div class="card-head">
        <Badge tone="neutral" mono>CATEGORY CHIPS</Badge>
        <Badge tone="crisis" mono>CARE SANCTUARY</Badge>
      </div>
      <p class="card-copy">
        Tap targets enforce 44px minimum height and wrap cleanly down to 320px viewports.
      </p>
      <div class="chip-grid" role="group" aria-label="Dua categories">
        {#each CATEGORIES as cat}
          <CategoryChip
            label={cat}
            selected={selectedCategory === cat}
            onclick={() => {
              selectedCategory = cat;
              showToast(`Selected category: ${cat}`, "accent");
            }}
          />
        {/each}
      </div>
    </SurfaceCard>

    <SurfaceCard tone="ops" padding="lg" class="showcase-card">
      <div class="card-head">
        <Badge tone="ops" mono>OPS · ISOLATED SURFACE</Badge>
        <Badge tone="qiyam" mono>CACHE-CONTROL: NO-STORE</Badge>
      </div>
      <h2 class="card-heading">Private Moderator Review Surface</h2>
      <p class="card-copy">
        Distinct Obsidian Violet header/card tint isolates moderator queues from the public Night Watch PWA.
      </p>
      <div class="badge-palette">
        <Badge tone="neutral">Neutral</Badge>
        <Badge tone="accent">Dawn Copper</Badge>
        <Badge tone="qiyam">Qiyam</Badge>
        <Badge tone="guidance">Guidance</Badge>
        <Badge tone="crisis">Crisis</Badge>
        <Badge tone="ops">Ops</Badge>
      </div>
    </SurfaceCard>
  </div>

  <ModalDialog
    open={modalOpen}
    title="Remove this dua permanently?"
    description="It will be erased immediately from the active shard and this device."
    onclose={() => (modalOpen = false)}
  >
    <p class="card-copy">
      Press Tab or Shift+Tab to verify focus stays inside the dialog, or press Escape to close and restore focus.
    </p>
    {#snippet actions()}
      <Button variant="ghost" onclick={() => (modalOpen = false)}>Keep Dua</Button>
      <Button
        variant="danger"
        onclick={() => {
          modalOpen = false;
          showToast("Dua removed permanently", "crisis");
        }}
      >
        Delete Permanently
      </Button>
    {/snippet}
  </ModalDialog>

  <BottomSheet
    open={sheetOpen}
    title="Local Night Watch"
    description="Your city is in the last third of the night. Pray through one quiet card at a time."
    onclose={() => (sheetOpen = false)}
  >
    <p class="card-copy">
      BottomSheet anchors to the thumb zone on narrow mobile screens and elevates cleanly on desktop.
    </p>
    {#snippet footer()}
      <Button
        variant="primary"
        fullWidth
        onclick={() => {
          sheetOpen = false;
          showToast("Entered Night Watch", "qiyam");
        }}
      >
        Enter Night Watch
      </Button>
    {/snippet}
  </BottomSheet>

  <ToastRegion message={toastMessage} tone={toastTone} />
</main>

<style>
  :global(*),
  :global(*::before),
  :global(*::after) {
    box-sizing: border-box;
  }

  :global(html),
  :global(body) {
    margin: 0;
    padding: 0;
    background-color: var(--bg-canvas);
    color: var(--fg-primary);
    font-family: var(--font-sans);
    line-height: 1.5;
    -webkit-font-smoothing: antialiased;
    overflow-x: clip;
  }

  .showcase-root {
    max-width: 1180px;
    margin: 0 auto;
    padding: 20px 14px 80px;
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .showcase-header {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: flex-end;
    gap: 14px;
    padding-bottom: 16px;
    border-bottom: 1px solid var(--border-subtle);
  }

  .showcase-brand {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }

  .showcase-eyebrow {
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    letter-spacing: 0.14em;
    color: var(--accent);
  }

  .showcase-lockup {
    display: flex;
    align-items: baseline;
    gap: 10px;
    flex-wrap: wrap;
  }

  .showcase-title {
    margin: 0;
    font-family: var(--font-display);
    font-size: clamp(1.75rem, 4vw, 2.4rem);
    font-weight: 400;
    line-height: 1.15;
    color: var(--fg-primary);
  }

  .showcase-arabic {
    font-family: var(--font-arabic);
    font-size: 1.4rem;
    color: var(--accent);
  }

  .showcase-subtitle {
    margin: 0;
    max-width: 62ch;
    font-size: 0.9rem;
    color: var(--fg-secondary);
  }

  .showcase-header-badges {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }

  .showcase-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 16px;
  }

  @media (min-width: 768px) {
    .showcase-root {
      padding: 28px 24px 88px;
    }

    .showcase-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  :global(.showcase-card) {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .card-head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }

  .card-heading {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.45rem;
    font-weight: 400;
    line-height: 1.2;
    color: var(--fg-primary);
  }

  .card-arabic {
    margin: 0;
    font-family: var(--font-arabic);
    font-size: 1.38rem;
    line-height: 1.98;
    color: var(--fg-primary);
  }

  .card-copy {
    margin: 0;
    font-size: 0.875rem;
    color: var(--fg-secondary);
  }

  .button-stack {
    margin-top: auto;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .button-row {
    display: grid;
    grid-template-columns: 1fr;
    gap: 8px;
  }

  @media (min-width: 380px) {
    .button-row {
      grid-template-columns: 1fr 1fr;
    }
  }

  .chip-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .badge-palette {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
</style>
