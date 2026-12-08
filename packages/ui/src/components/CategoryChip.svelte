<script lang="ts">
import type { HTMLButtonAttributes } from "svelte/elements";

interface Props extends Omit<HTMLButtonAttributes, "class"> {
  label: string;
  selected?: boolean;
  class?: string;
}

let {
  label,
  selected = false,
  disabled = false,
  class: className = "",
  ...rest
}: Props = $props();
</script>

<button
  type="button"
  class="ft-chip {selected ? 'ft-chip--selected' : ''} {className}"
  aria-pressed={selected ? "true" : "false"}
  {disabled}
  {...rest}
>
  {label}
</button>

<style>
  .ft-chip {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    padding: 8px 12px;
    border-radius: var(--radius-chip);
    border: 1px solid var(--border-subtle);
    background-color: var(--bg-elevated);
    color: var(--fg-secondary);
    font-family: var(--font-sans);
    font-size: 0.8125rem;
    font-weight: 500;
    line-height: 1.25;
    max-width: 100%;
    white-space: normal;
    text-align: center;
    cursor: pointer;
    transition:
      background-color var(--motion-duration-fast) var(--motion-ease),
      border-color var(--motion-duration-fast) var(--motion-ease),
      color var(--motion-duration-fast) var(--motion-ease);
  }

  .ft-chip:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  .ft-chip:hover:not(:disabled) {
    color: var(--fg-primary);
    border-color: var(--border-interactive);
  }

  .ft-chip--selected {
    background-color: var(--bg-subtle);
    color: var(--fg-primary);
    border-color: var(--accent);
  }

  .ft-chip:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
</style>
