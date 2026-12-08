<script lang="ts">
export type ToastTone = "neutral" | "accent" | "qiyam" | "guidance" | "crisis";

export interface ToastItem {
  readonly id: string;
  readonly message: string;
  readonly tone?: ToastTone;
}

interface Props {
  message?: string | null;
  tone?: ToastTone;
  toasts?: readonly ToastItem[];
  class?: string;
}

let {
  message = null,
  tone = "accent",
  toasts = [],
  class: className = "",
}: Props = $props();

const activeItems = $derived.by(() => {
  if (toasts.length > 0) {
    return toasts;
  }
  if (message && message.trim().length > 0) {
    return [{ id: "active-toast", message, tone }];
  }
  return [] as ToastItem[];
});
</script>

<div
  class="ft-toast-region {className}"
  role="status"
  aria-live="polite"
  aria-atomic="true"
>
  {#each activeItems as item (item.id)}
    <div class="ft-toast ft-toast--{item.tone ?? 'accent'}">
      {item.message}
    </div>
  {/each}
</div>

<style>
  .ft-toast-region {
    position: fixed;
    right: 16px;
    bottom: 16px;
    left: 16px;
    z-index: 40;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 8px;
    pointer-events: none;
  }

  .ft-toast {
    pointer-events: none;
    max-width: min(420px, 100%);
    padding: 10px 14px;
    border-radius: var(--radius-button);
    background-color: var(--bg-card);
    color: var(--fg-primary);
    border: 1px solid var(--border-interactive);
    font-family: var(--font-sans);
    font-size: 0.84rem;
    line-height: 1.4;
    transition:
      opacity var(--motion-duration-fast) var(--motion-ease),
      transform var(--motion-duration-fast) var(--motion-ease);
  }

  .ft-toast--accent {
    border-color: var(--accent);
  }

  .ft-toast--qiyam {
    border-color: var(--qiyam);
    color: var(--qiyam);
  }

  .ft-toast--guidance {
    border-color: var(--guidance);
    color: var(--guidance);
  }

  .ft-toast--crisis {
    border-color: var(--crisis);
    color: var(--crisis);
  }
</style>
