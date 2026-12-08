import { getContext, setContext } from "svelte";

export type PublicNavKey = "globe" | "watch" | "compose" | "my-duas" | "qiyam";

export interface PublicShellStatus {
  modeBadge: string;
  modeTone: "neutral" | "accent" | "qiyam" | "guidance";
  localTimeLabel: string | null;
  offline: boolean;
  wsDegraded: boolean;
}

const SHELL_CONTEXT_KEY = Symbol("final-third-public-shell");

export function createDefaultShellStatus(): PublicShellStatus {
  return {
    modeBadge: "DAYTIME WATCH",
    modeTone: "neutral",
    localTimeLabel: null,
    offline: false,
    wsDegraded: false,
  };
}

export function setShellStatusContext(status: PublicShellStatus): void {
  setContext(SHELL_CONTEXT_KEY, status);
}

export function getShellStatusContext(): PublicShellStatus | null {
  return getContext<PublicShellStatus | undefined>(SHELL_CONTEXT_KEY) ?? null;
}
