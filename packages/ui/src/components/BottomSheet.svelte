<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  open: boolean;
  title: string;
  description?: string;
  onclose?: () => void;
  children?: Snippet;
  footer?: Snippet;
}

let {
  open,
  title,
  description,
  onclose,
  children,
  footer,
}: Props = $props();

const uid = $props.id();
const titleId = `${uid}-sheet-title`;
const descId = `${uid}-sheet-desc`;

let sheetEl = $state<HTMLDivElement | null>(null);
let previousFocus: HTMLElement | null = null;

function getFocusable(container: HTMLElement): HTMLElement[] {
  const selector = [
    "button:not([disabled])",
    "a[href]",
    "input:not([disabled])",
    "select:not([disabled])",
    "textarea:not([disabled])",
    '[tabindex]:not([tabindex="-1"])',
  ].join(",");
  return Array.from(container.querySelectorAll<HTMLElement>(selector)).filter(
    (el) => el.getAttribute("aria-hidden") !== "true",
  );
}

$effect(() => {
  if (!open || !sheetEl) return;
  previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const target = getFocusable(sheetEl)[0] ?? sheetEl;
  queueMicrotask(() => {
    target.focus();
  });

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onclose?.();
      return;
    }
    if (event.key === "Tab" && sheetEl) {
      const items = getFocusable(sheetEl);
      if (items.length === 0) {
        event.preventDefault();
        sheetEl.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || active === sheetEl || !sheetEl.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !sheetEl.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    }
  };

  document.addEventListener("keydown", onKeyDown);
  return () => {
    document.removeEventListener("keydown", onKeyDown);
    if (previousFocus?.isConnected) {
      previousFocus.focus();
    }
    previousFocus = null;
  };
});

function handleBackdropClick(event: MouseEvent) {
  if (event.target === event.currentTarget) {
    onclose?.();
  }
}
</script>

{#if open}
  <div class="ft-sheet-backdrop" role="presentation" onclick={handleBackdropClick}>
    <div
      bind:this={sheetEl}
      class="ft-sheet"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      tabindex="-1"
    >
      <div class="ft-sheet__handle" aria-hidden="true"></div>
      <header class="ft-sheet__header">
        <div class="ft-sheet__titles">
          <h2 id={titleId} class="ft-sheet__title">{title}</h2>
          {#if description}
            <p id={descId} class="ft-sheet__desc">{description}</p>
          {/if}
        </div>
        <button
          type="button"
          class="ft-sheet__close"
          aria-label="Close panel"
          onclick={() => onclose?.()}
        >
          ✕
        </button>
      </header>

      {#if children}
        <div class="ft-sheet__body">
          {@render children()}
        </div>
      {/if}

      {#if footer}
        <footer class="ft-sheet__footer">
          {@render footer()}
        </footer>
      {/if}
    </div>
  </div>
{/if}

<style>
  .ft-sheet-backdrop {
    position: fixed;
    inset: 0;
    z-index: 50;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    background-color: var(--backdrop-scrim);
    padding: 0;
  }

  .ft-sheet {
    width: 100%;
    max-width: 560px;
    max-height: 88dvh;
    overflow-y: auto;
    background-color: var(--bg-card);
    color: var(--fg-primary);
    border: 1px solid var(--border-subtle);
    border-top-left-radius: var(--radius-card);
    border-top-right-radius: var(--radius-card);
    padding: 12px 16px 20px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    box-shadow: inset 0 0 0 1px var(--border-inset);
    transition: transform var(--motion-duration-base) var(--motion-ease);
  }

  @media (min-width: 640px) {
    .ft-sheet-backdrop {
      align-items: center;
      padding: 24px;
    }

    .ft-sheet {
      border-radius: var(--radius-card);
      padding: 18px 20px 22px;
    }
  }

  .ft-sheet__handle {
    width: 36px;
    height: 4px;
    border-radius: var(--radius-chip);
    background-color: var(--border-subtle);
    margin: 0 auto 2px;
  }

  @media (min-width: 640px) {
    .ft-sheet__handle {
      display: none;
    }
  }

  .ft-sheet__header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
  }

  .ft-sheet__titles {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }

  .ft-sheet__title {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.4rem;
    font-weight: 400;
    line-height: 1.2;
    color: var(--fg-primary);
  }

  .ft-sheet__desc {
    margin: 0;
    font-size: 0.875rem;
    line-height: 1.5;
    color: var(--fg-secondary);
  }

  .ft-sheet__close {
    flex-shrink: 0;
    min-width: 44px;
    min-height: 44px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: var(--radius-button);
    border: 1px solid var(--border-subtle);
    background-color: var(--bg-elevated);
    color: var(--fg-secondary);
    cursor: pointer;
    font-size: 1rem;
  }

  .ft-sheet__close:hover {
    color: var(--fg-primary);
    border-color: var(--border-interactive);
  }

  .ft-sheet__close:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  .ft-sheet__body {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .ft-sheet__footer {
    margin-top: auto;
    padding-top: 8px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
</style>
