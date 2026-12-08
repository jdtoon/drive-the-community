<script lang="ts">
import type { OpsSessionResponse } from "@final-third/rpc-types";
import { Badge, Button, SurfaceCard, ToastRegion } from "@final-third/ui";
import { onMount } from "svelte";
import {
  OFFLINE_BLOCKED_MESSAGE,
  opsClient,
  purgeOpsServiceWorkerCaches,
} from "$lib/api/ops-client";
import AccessGate from "$lib/components/AccessGate.svelte";
import OpsShell from "$lib/components/OpsShell.svelte";

type GateState =
  | { readonly kind: "loading" }
  | { readonly kind: "ok"; readonly session: OpsSessionResponse }
  | {
      readonly kind: "blocked";
      readonly gate: "unauthorized" | "forbidden" | "offline";
      readonly message: string;
    }
  | { readonly kind: "error"; readonly message: string };

let viewState = $state<GateState>({ kind: "loading" });
let toastMessage = $state<string | null>(null);
let toastTone = $state<"accent" | "qiyam" | "guidance" | "crisis">("accent");

function announce(message: string, tone: "accent" | "qiyam" | "guidance" | "crisis" = "accent") {
  toastMessage = message;
  toastTone = tone;
}

async function verifySession() {
  viewState = { kind: "loading" };
  const result = await opsClient.fetchSession();
  switch (result.kind) {
    case "ok":
      viewState = { kind: "ok", session: result.data };
      return;
    case "unauthorized":
      viewState = { kind: "blocked", gate: "unauthorized", message: result.message };
      return;
    case "forbidden":
      viewState = { kind: "blocked", gate: "forbidden", message: result.message };
      return;
    case "offline":
      viewState = { kind: "blocked", gate: "offline", message: result.message };
      return;
    case "error":
      viewState = { kind: "error", message: result.message };
      return;
  }
}

async function handleSignOut() {
  await purgeOpsServiceWorkerCaches();
  viewState = {
    kind: "blocked",
    gate: "unauthorized",
    message: "Local Ops session cleared and Service Worker caches purged. Re-authenticate via Cloudflare Access to continue.",
  };
  announce("Session state cleared and shell caches purged.", "qiyam");
}

onMount(() => {
  void verifySession();

  const onOffline = () => {
    viewState = {
      kind: "blocked",
      gate: "offline",
      message: OFFLINE_BLOCKED_MESSAGE,
    };
  };
  const onOnline = () => {
    void verifySession();
  };

  window.addEventListener("offline", onOffline);
  window.addEventListener("online", onOnline);
  return () => {
    window.removeEventListener("offline", onOffline);
    window.removeEventListener("online", onOnline);
  };
});

const activeSession = $derived(viewState.kind === "ok" ? viewState.session : null);
</script>

<svelte:head>
  <title>Final Third Ops · Guardian Console</title>
</svelte:head>

<OpsShell
  title="Guardian Console"
  activeNav="home"
  session={activeSession}
  onsignout={handleSignOut}
>
  {#if viewState.kind === "loading"}
    <SurfaceCard padding="lg">
      <div class="ops-loading" aria-busy="true">
        <Badge tone="neutral" mono>VERIFYING ACCESS</Badge>
        <p class="ops-muted">Checking Cloudflare Access RS256 session with ops-gateway…</p>
      </div>
    </SurfaceCard>
  {:else if viewState.kind === "blocked"}
    <AccessGate kind={viewState.gate} message={viewState.message} onretry={verifySession} />
  {:else if viewState.kind === "error"}
    <SurfaceCard tone="card" reticle={true} padding="lg">
      <div class="ops-loading">
        <Badge tone="crisis" mono>GATEWAY ERROR</Badge>
        <p>{viewState.message}</p>
        <Button variant="primary" onclick={verifySession}>Try Again</Button>
      </div>
    </SurfaceCard>
  {:else}
    <section class="overview-grid" aria-label="Ops surfaces">
      <SurfaceCard tone="card" reticle={true} padding="lg">
        <div class="overview-card">
          <Badge tone="accent" mono>SCREEN 08</Badge>
          <h2 class="overview-card__title">Adab Review Inbox</h2>
          <p class="overview-card__copy">
            Review borderline Workers AI holds and discreet user reports. Every resolution scrubs
            pending preview text and appends an immutable audit event.
          </p>
          <a href="/inbox" class="overview-card__cta">Open Adab Review Inbox</a>
        </div>
      </SurfaceCard>

      <SurfaceCard tone="card" reticle={true} padding="lg">
        <div class="overview-card">
          <Badge tone="qiyam" mono>SCREEN 09</Badge>
          <h2 class="overview-card__title">Telemetry, Controls &amp; Audit Trail</h2>
          <p class="overview-card__copy">
            Inspect rolling 24-hour guardrail counts, manage regional slow-mode or emergency pause
            controls, and audit SHA-256 rejection fingerprints.
          </p>
          <a href="/audit" class="overview-card__cta">Open Telemetry &amp; Audit</a>
        </div>
      </SurfaceCard>
    </section>

    <SurfaceCard tone="elevated" padding="md">
      <div class="posture-row">
        <span class="posture-label">SECURITY POSTURE</span>
        <span class="posture-value">
          Isolated origin · Zero plaintext safety retention · Zero offline cache · Role:
          <strong>{viewState.session.role}</strong>
        </span>
      </div>
    </SurfaceCard>
  {/if}
</OpsShell>

<ToastRegion message={toastMessage} tone={toastTone} />

<style>
  .ops-loading {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
  }

  .ops-muted {
    margin: 0;
    color: var(--fg-secondary);
  }

  .overview-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
  }

  .overview-card {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
    height: 100%;
  }

  .overview-card__title {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.38rem;
    font-weight: 400;
    color: var(--fg-primary);
  }

  .overview-card__copy {
    margin: 0;
    color: var(--fg-secondary);
    font-size: 0.9rem;
    flex: 1;
  }

  .overview-card__cta {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    padding: 10px 16px;
    border-radius: var(--radius-button);
    background-color: var(--accent);
    color: var(--on-accent);
    border: 1px solid var(--accent);
    font-weight: 600;
    font-size: 0.875rem;
    text-decoration: none;
  }

  .overview-card__cta:hover {
    background-color: var(--accent-soft);
    border-color: var(--accent-soft);
  }

  .posture-row {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
    justify-content: space-between;
  }

  .posture-label {
    font-family: var(--font-mono);
    font-size: 0.72rem;
    letter-spacing: 0.1em;
    color: var(--accent);
  }

  .posture-value {
    font-size: 0.85rem;
    color: var(--fg-secondary);
  }

  @media (max-width: 767px) {
    .overview-grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
