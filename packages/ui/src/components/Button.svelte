<script lang="ts">
import type { Snippet } from "svelte";
import type { HTMLButtonAttributes } from "svelte/elements";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

interface Props extends Omit<HTMLButtonAttributes, "class"> {
  variant?: ButtonVariant;
  loading?: boolean;
  fullWidth?: boolean;
  class?: string;
  children?: Snippet;
}

let {
  variant = "primary",
  type = "button",
  disabled = false,
  loading = false,
  fullWidth = false,
  class: className = "",
  children,
  ...rest
}: Props = $props();
</script>

<button
  {type}
  class="ft-btn ft-btn--{variant} {fullWidth ? 'ft-btn--full' : ''} {className}"
  disabled={disabled || loading}
  aria-busy={loading ? "true" : undefined}
  {...rest}
>
  {#if children}
    {@render children()}
  {/if}
</button>

<style>
  .ft-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 44px;
    min-width: 44px;
    padding: 10px 16px;
    border-radius: var(--radius-button);
    font-family: var(--font-sans);
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.2;
    cursor: pointer;
    border: 1px solid transparent;
    text-decoration: none;
    transition:
      background-color var(--motion-duration-fast) var(--motion-ease),
      border-color var(--motion-duration-fast) var(--motion-ease),
      color var(--motion-duration-fast) var(--motion-ease),
      opacity var(--motion-duration-fast) var(--motion-ease);
  }

  .ft-btn--full {
    width: 100%;
  }

  .ft-btn:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  .ft-btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .ft-btn--primary {
    background-color: var(--accent);
    color: var(--on-accent);
    border-color: var(--accent);
  }

  .ft-btn--primary:hover:not(:disabled) {
    background-color: var(--accent-soft);
    border-color: var(--accent-soft);
  }

  .ft-btn--secondary {
    background-color: var(--bg-subtle);
    color: var(--fg-primary);
    border-color: var(--border-interactive);
  }

  .ft-btn--secondary:hover:not(:disabled) {
    background-color: var(--bg-card);
    border-color: var(--accent);
  }

  .ft-btn--ghost {
    background-color: transparent;
    color: var(--fg-secondary);
    border-color: var(--border-subtle);
  }

  .ft-btn--ghost:hover:not(:disabled) {
    color: var(--fg-primary);
    border-color: var(--border-interactive);
    background-color: var(--bg-subtle);
  }

  .ft-btn--danger {
    background-color: color-mix(in srgb, var(--crisis) 14%, transparent);
    color: var(--crisis);
    border-color: color-mix(in srgb, var(--crisis) 45%, transparent);
  }

  .ft-btn--danger:hover:not(:disabled) {
    background-color: color-mix(in srgb, var(--crisis) 22%, transparent);
    border-color: var(--crisis);
  }
</style>
