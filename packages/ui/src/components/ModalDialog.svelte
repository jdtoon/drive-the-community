<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  open: boolean;
  title: string;
  description?: string;
  onclose?: () => void;
  children?: Snippet;
  actions?: Snippet;
}

let {
  open,
  title,
  description,
  onclose,
  children,
  actions,
}: Props = $props();

const uid = $props.id();
const titleId = `${uid}-modal-title`;
const descId = `${uid}-modal-desc`;

let dialogEl = $state<HTMLDivElement | null>(null);
let previousFocus: HTMLElement | null = null;

function getFocusableElements(container: HTMLElement): HTMLElement[] {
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
  if (!open || !dialogEl) return;
  previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const focusables = getFocusableElements(dialogEl);
  const initialTarget = focusables[0] ?? dialogEl;
  queueMicrotask(() => {
    initialTarget.focus();
  });

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onclose?.();
      return;
    }
    if (event.key === "Tab" && dialogEl) {
      const items = getFocusableElements(dialogEl);
      if (items.length === 0) {
        event.preventDefault();
        dialogEl.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || active === dialogEl || !dialogEl.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !dialogEl.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    }
  };

  document.addEventListener("keydown", handleKeyDown);
  return () => {
    document.removeEventListener("keydown", handleKeyDown);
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
  <div class="ft-modal-backdrop" role="presentation" onclick={handleBackdropClick}>
    <div
      bind:this={dialogEl}
      class="ft-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      tabindex="-1"
    >
      <header class="ft-modal__header">
        <h2 id={titleId} class="ft-modal__title">{title}</h2>
        <button
          type="button"
          class="ft-modal__close"
          aria-label="Close dialog"
          onclick={() => onclose?.()}
        >
          ✕
        </button>
      </header>

      {#if description}
        <p id={descId} class="ft-modal__desc">{description}</p>
      {/if}

      {#if children}
        <div class="ft-modal__body">
          {@render children()}
        </div>
      {/if}

      {#if actions}
        <footer class="ft-modal__actions">
          {@render actions()}
        </footer>
      {/if}
    </div>
  </div>
{/if}

<style>
  .ft-modal-backdrop {
    position: fixed;
    inset: 0;
    z-index: 60;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    background-color: var(--backdrop-scrim);
  }

  .ft-modal {
    width: 100%;
    max-width: 460px;
    max-height: 90dvh;
    overflow-y: auto;
    background-color: var(--bg-card);
    color: var(--fg-primary);
    border: 1px solid var(--border-interactive);
    border-radius: var(--radius-card);
    box-shadow: inset 0 0 0 1px var(--border-inset);
    padding: 18px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .ft-modal:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  .ft-modal__header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
  }

  .ft-modal__title {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.38rem;
    font-weight: 400;
    line-height: 1.2;
    color: var(--fg-primary);
  }

  .ft-modal__close {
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

  .ft-modal__close:hover {
    color: var(--fg-primary);
    border-color: var(--border-interactive);
  }

  .ft-modal__close:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  .ft-modal__desc {
    margin: 0;
    font-size: 0.875rem;
    line-height: 1.5;
    color: var(--fg-secondary);
  }

  .ft-modal__body {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .ft-modal__actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 8px;
    padding-top: 4px;
  }
</style>
