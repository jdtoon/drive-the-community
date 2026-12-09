<script lang="ts">
import { Badge } from "@final-third/ui";
import type { Snippet } from "svelte";
import { PREVIEW_BANNER_LABEL } from "$lib/state/preview-mode.js";
import type { PublicNavKey, PublicShellStatus } from "$lib/state/shell-context.js";

interface Props {
  activeNav: PublicNavKey;
  status: PublicShellStatus;
  children?: Snippet;
}

let { activeNav, status, children }: Props = $props();

const NAV_ITEMS: readonly { readonly key: PublicNavKey; readonly label: string; readonly href: string }[] = [
  { key: "globe", label: "Globe", href: "/" },
  { key: "watch", label: "Watch", href: "/watch" },
  { key: "my-duas", label: "My Duas", href: "/my-duas" },
  { key: "qiyam", label: "Qiyam", href: "/qiyam" },
];
</script>

<div class="public-frame">
  <header class="public-topbar">
    <div class="public-topbar__inner">
      <a href="/" class="brand-lockup" aria-label="The Final Third Home">
        <span class="brand-arabic" lang="ar" dir="rtl">ثلث</span>
        <span class="brand-titles">
          <span class="brand-name">The Final Third</span>
          <span class="privacy-line">Zero accounts · Coarse city only</span>
        </span>
      </a>

      <div class="topbar-badges">
        {#if status.localTimeLabel}
          <Badge tone="neutral" mono>{status.localTimeLabel} LOCAL</Badge>
        {/if}
        <Badge tone={status.modeTone} mono>{status.modeBadge}</Badge>
        {#if status.offline}
          <Badge tone="guidance" mono>OFFLINE</Badge>
        {:else if status.wsDegraded}
          <Badge tone="neutral" mono>ARCS PAUSED</Badge>
        {/if}
      </div>
    </div>
  </header>

  {#if status.previewMode}
    <div class="preview-topbar" role="status" aria-live="polite">
      <div class="preview-topbar__inner">
        <span class="preview-topbar__label">
          <span class="preview-topbar__dot" aria-hidden="true">●</span>
          <span>{PREVIEW_BANNER_LABEL}</span>
        </span>
        <button
          type="button"
          class="preview-exit-btn"
          onclick={() => status.onExitPreview?.()}
        >
          Exit Preview
        </button>
      </div>
    </div>
  {/if}

  <main class="public-main">
    {#if children}
      {@render children()}
    {/if}
  </main>

  <nav class="public-bottom-nav" aria-label="Primary navigation">
    <div class="public-bottom-nav__inner">
      {#each NAV_ITEMS as item (item.key)}
        <a
          href={item.href}
          class="nav-item {activeNav === item.key ? 'nav-item--active' : ''}"
          aria-current={activeNav === item.key ? "page" : undefined}
        >
          <span class="nav-item__label">{item.label}</span>
        </a>
      {/each}
    </div>
  </nav>
</div>

<style>
  .public-frame {
    min-height: 100dvh;
    width: 100%;
    max-width: 100%;
    display: flex;
    flex-direction: column;
    background-color: var(--bg-canvas);
    color: var(--fg-primary);
  }

  .public-topbar {
    border-bottom: 1px solid var(--border-subtle);
    background-color: var(--bg-elevated);
    padding: 10px 11px;
  }

  @media (min-width: 390px) {
    .public-topbar {
      padding: 12px 15px;
    }
  }

  .public-topbar__inner {
    width: 100%;
    max-width: 1180px;
    margin: 0 auto;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 12px;
  }

  .brand-lockup {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
    min-height: 44px;
    text-decoration: none;
    color: inherit;
  }

  .brand-arabic {
    font-family: var(--font-arabic);
    font-size: 1.65rem;
    font-weight: 600;
    line-height: 1.2;
    color: var(--accent);
    flex-shrink: 0;
  }

  .brand-titles {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .brand-name {
    font-family: var(--font-display);
    font-size: 1.38rem;
    font-weight: 400;
    line-height: 1.15;
    color: var(--fg-primary);
    white-space: nowrap;
  }

  @media (min-width: 390px) {
    .brand-name {
      font-size: 1.56rem;
    }
  }

  .privacy-line {
    font-family: var(--font-mono);
    font-size: 0.64rem;
    letter-spacing: 0.06em;
    color: var(--fg-muted);
  }

  .topbar-badges {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    max-width: 100%;
  }

  .preview-topbar {
    border-bottom: 1px solid var(--border-interactive);
    background-color: var(--bg-card);
    padding: 8px 11px;
  }

  @media (min-width: 390px) {
    .preview-topbar {
      padding: 8px 15px;
    }
  }

  .preview-topbar__inner {
    width: 100%;
    max-width: 1180px;
    margin: 0 auto;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 12px;
  }

  .preview-topbar__label {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-family: var(--font-mono);
    font-size: 0.72rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--accent);
    min-width: 0;
  }

  .preview-topbar__dot {
    font-size: 0.65rem;
    flex-shrink: 0;
  }

  .preview-exit-btn {
    min-height: 44px;
    min-width: 44px;
    padding: 6px 12px;
    border-radius: var(--radius-button);
    border: 1px solid var(--accent);
    background-color: var(--bg-elevated);
    color: var(--fg-primary);
    font-family: var(--font-sans);
    font-size: 0.78rem;
    font-weight: 600;
    cursor: pointer;
    transition:
      background-color var(--motion-duration-fast) var(--motion-ease),
      border-color var(--motion-duration-fast) var(--motion-ease);
  }

  .preview-exit-btn:hover {
    background-color: var(--bg-subtle);
  }

  .preview-exit-btn:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  .public-main {
    flex: 1;
    width: 100%;
    max-width: 1180px;
    margin: 0 auto;
    padding: 13px 11px 76px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  @media (min-width: 390px) {
    .public-main {
      padding: 16px 15px 80px;
      gap: 16px;
    }
  }

  @media (min-width: 960px) {
    .public-main {
      padding: 20px 20px 84px;
      gap: 20px;
    }
  }

  .public-bottom-nav {
    position: fixed;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 30;
    background-color: var(--bg-elevated);
    border-top: 1px solid var(--border-subtle);
    padding: 6px 8px calc(6px + env(safe-area-inset-bottom, 0px));
  }

  .public-bottom-nav__inner {
    width: 100%;
    max-width: 640px;
    margin: 0 auto;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
  }

  .nav-item {
    min-height: 44px;
    min-width: 44px;
    padding: 6px 4px;
    border-radius: var(--radius-button);
    border: 1px solid transparent;
    background-color: transparent;
    color: var(--fg-secondary);
    text-decoration: none;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: var(--font-sans);
    font-size: 0.78rem;
    font-weight: 500;
    transition:
      background-color var(--motion-duration-fast) var(--motion-ease),
      border-color var(--motion-duration-fast) var(--motion-ease),
      color var(--motion-duration-fast) var(--motion-ease);
  }

  .nav-item__label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .nav-item:hover {
    color: var(--fg-primary);
    background-color: var(--bg-subtle);
  }

  .nav-item--active {
    color: var(--accent);
    background-color: var(--bg-card);
    border-color: var(--border-interactive);
    font-weight: 600;
  }

  .nav-item:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
</style>
