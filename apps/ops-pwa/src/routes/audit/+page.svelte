<script lang="ts">
import type {
  AuditEvent,
  OpsSessionResponse,
  RegionControlsSnapshot,
  RegionShard,
  SlowModeSeconds,
  TelemetrySummary,
} from "@final-third/rpc-types";
import { Badge, Button, SurfaceCard, ToastRegion } from "@final-third/ui";
import { onMount } from "svelte";
import {
  OFFLINE_BLOCKED_MESSAGE,
  opsClient,
  purgeOpsServiceWorkerCaches,
} from "$lib/api/ops-client";
import AccessGate from "$lib/components/AccessGate.svelte";
import AuditLogSection, {
  type DecisionFilter,
  type ShardFilter,
} from "$lib/components/AuditLogSection.svelte";
import OpsShell from "$lib/components/OpsShell.svelte";
import ShardControlsPanel from "$lib/components/ShardControlsPanel.svelte";

type AuditPageStatus =
  | { readonly kind: "loading" }
  | { readonly kind: "ready" }
  | {
      readonly kind: "blocked";
      readonly gate: "unauthorized" | "forbidden" | "offline";
      readonly message: string;
    }
  | { readonly kind: "error"; readonly message: string };

let status = $state<AuditPageStatus>({ kind: "loading" });
let session = $state<OpsSessionResponse | null>(null);
let telemetry = $state<TelemetrySummary | null>(null);
let controls = $state<RegionControlsSnapshot | null>(null);
let auditItems = $state<AuditEvent[]>([]);
let nextCursor = $state<string | null>(null);
let loadingMore = $state(false);

let shardFilter = $state<ShardFilter>("all");
let decisionFilter = $state<DecisionFilter>("all");

let toastMessage = $state<string | null>(null);
let toastTone = $state<"accent" | "qiyam" | "guidance" | "crisis">("accent");

function announce(message: string, tone: "accent" | "qiyam" | "guidance" | "crisis" = "accent") {
  toastMessage = message;
  toastTone = tone;
}

function clearSensitiveState() {
  telemetry = null;
  controls = null;
  auditItems = [];
  nextCursor = null;
}

async function loadPage() {
  status = { kind: "loading" };

  if (!session) {
    const sessionRes = await opsClient.fetchSession();
    if (sessionRes.kind === "ok") {
      session = sessionRes.data;
    } else if (
      sessionRes.kind === "unauthorized" ||
      sessionRes.kind === "forbidden" ||
      sessionRes.kind === "offline"
    ) {
      clearSensitiveState();
      session = null;
      status = { kind: "blocked", gate: sessionRes.kind, message: sessionRes.message };
      return;
    } else {
      clearSensitiveState();
      status = { kind: "error", message: sessionRes.message };
      return;
    }
  }

  const activeShard = shardFilter !== "all" ? shardFilter : undefined;
  const activeDecision = decisionFilter !== "all" ? decisionFilter : undefined;

  const [telemetryRes, controlsRes, auditRes] = await Promise.all([
    opsClient.fetchTelemetry(activeShard),
    opsClient.fetchRegionControls(),
    opsClient.fetchAuditEvents({
      ...(activeShard ? { shard: activeShard } : {}),
      ...(activeDecision ? { decision: activeDecision } : {}),
      limit: 25,
    }),
  ]);

  for (const res of [telemetryRes, controlsRes, auditRes]) {
    if (res.kind === "unauthorized" || res.kind === "forbidden" || res.kind === "offline") {
      clearSensitiveState();
      if (res.kind === "unauthorized") session = null;
      status = { kind: "blocked", gate: res.kind, message: res.message };
      return;
    }
    if (res.kind === "error") {
      status = { kind: "error", message: res.message };
      return;
    }
  }

  if (telemetryRes.kind === "ok") telemetry = telemetryRes.data;
  if (controlsRes.kind === "ok") controls = controlsRes.data;
  if (auditRes.kind === "ok") {
    auditItems = auditRes.data.items;
    nextCursor = auditRes.data.nextCursor;
  }

  status = { kind: "ready" };
}

function handleFilterChange(nextShard: ShardFilter, nextDecision: DecisionFilter) {
  shardFilter = nextShard;
  decisionFilter = nextDecision;
  void loadPage();
}

async function loadMoreAudit() {
  if (!nextCursor || loadingMore) return;
  loadingMore = true;

  const activeShard = shardFilter !== "all" ? shardFilter : undefined;
  const activeDecision = decisionFilter !== "all" ? decisionFilter : undefined;
  const res = await opsClient.fetchAuditEvents({
    ...(activeShard ? { shard: activeShard } : {}),
    ...(activeDecision ? { decision: activeDecision } : {}),
    limit: 25,
    cursor: nextCursor,
  });

  loadingMore = false;

  if (res.kind === "ok") {
    auditItems = [...auditItems, ...res.data.items];
    nextCursor = res.data.nextCursor;
    return;
  }
  if (res.kind === "unauthorized" || res.kind === "forbidden" || res.kind === "offline") {
    clearSensitiveState();
    status = { kind: "blocked", gate: res.kind, message: res.message };
    return;
  }
  announce(res.message, "crisis");
}

async function handleControlConfirm(
  shard: RegionShard,
  slowModeSeconds: SlowModeSeconds,
  paused: boolean,
  reasonNote: string,
): Promise<string | null> {
  const result = await opsClient.updateRegionControl(shard, {
    slowMode: slowModeSeconds > 0,
    slowModeSeconds,
    paused,
    reasonNote,
  });
  switch (result.kind) {
    case "ok":
      if (controls) {
        controls = {
          controls: {
            ...controls.controls,
            [shard]: result.data,
          },
        };
      }
      {
        const activeShard = shardFilter !== "all" ? shardFilter : undefined;
        const activeDecision = decisionFilter !== "all" ? decisionFilter : undefined;
        const refreshedAudit = await opsClient.fetchAuditEvents({
          ...(activeShard ? { shard: activeShard } : {}),
          ...(activeDecision ? { decision: activeDecision } : {}),
          limit: 25,
        });
        if (refreshedAudit.kind === "ok") {
          auditItems = refreshedAudit.data.items;
          nextCursor = refreshedAudit.data.nextCursor;
        }
      }
      announce(`Updated ${shard.toUpperCase()} controls and recorded audit event.`, "qiyam");
      return null;
    case "unauthorized":
    case "offline":
      clearSensitiveState();
      session = null;
      status = { kind: "blocked", gate: result.kind, message: result.message };
      return result.message;
    case "forbidden":
      announce(result.message, "crisis");
      return result.message;
    case "error":
      return result.message;
  }
}

async function handleSignOut() {
  clearSensitiveState();
  session = null;
  await purgeOpsServiceWorkerCaches();
  status = {
    kind: "blocked",
    gate: "unauthorized",
    message:
      "Local audit state cleared and Service Worker caches purged. Re-authenticate via Cloudflare Access.",
  };
  announce("Telemetry cleared and shell caches purged.", "qiyam");
}

onMount(() => {
  void loadPage();

  const onOffline = () => {
    clearSensitiveState();
    status = { kind: "blocked", gate: "offline", message: OFFLINE_BLOCKED_MESSAGE };
  };
  const onOnline = () => {
    void loadPage();
  };

  window.addEventListener("offline", onOffline);
  window.addEventListener("online", onOnline);
  return () => {
    window.removeEventListener("offline", onOffline);
    window.removeEventListener("online", onOnline);
  };
});

const isAuditor = $derived(session?.role === "auditor");
</script>

<svelte:head>
  <title>Guardrail Telemetry &amp; Audit · Final Third Ops</title>
</svelte:head>

<OpsShell
  title="Guardrail Telemetry & Audit"
  activeNav="audit"
  {session}
  onsignout={handleSignOut}
>
  {#if status.kind === "blocked"}
    <AccessGate kind={status.gate} message={status.message} onretry={loadPage} />
  {:else if status.kind === "loading"}
    <div class="loading-stack" aria-busy="true">
      <div class="telemetry-grid">
        {#each [1, 2, 3, 4] as idx (idx)}
          <SurfaceCard padding="md">
            <div class="skeleton-tile"></div>
          </SurfaceCard>
        {/each}
      </div>
    </div>
  {:else if status.kind === "error"}
    <SurfaceCard tone="card" reticle={true} padding="lg">
      <div class="state-box">
        <Badge tone="crisis" mono>TELEMETRY ERROR</Badge>
        <p class="state-copy">{status.message}</p>
        <Button variant="primary" onclick={loadPage}>Try Again</Button>
      </div>
    </SurfaceCard>
  {:else}
    {#if telemetry}
      <section class="telemetry-section" aria-labelledby="telemetry-heading">
        <div class="section-head">
          <h2 id="telemetry-heading" class="section-title">24-Hour Guardrail Summary</h2>
          <span class="window-label">{telemetry.windowStartIso} → {telemetry.windowEndIso}</span>
        </div>

        <div class="telemetry-grid">
          <SurfaceCard tone="card" reticle={true} padding="md">
            <div class="metric-tile">
              <span class="metric-label">Approved</span>
              <span class="metric-value metric-value--qiyam">{telemetry.approved}</span>
            </div>
          </SurfaceCard>
          <SurfaceCard tone="card" reticle={true} padding="md">
            <div class="metric-tile">
              <span class="metric-label">Soft-Rejected</span>
              <span class="metric-value metric-value--guidance">{telemetry.softRejected}</span>
            </div>
          </SurfaceCard>
          <SurfaceCard tone="card" reticle={true} padding="md">
            <div class="metric-tile">
              <span class="metric-label">Held for Review</span>
              <span class="metric-value metric-value--accent">{telemetry.flaggedReview}</span>
            </div>
          </SurfaceCard>
          <SurfaceCard tone="card" reticle={true} padding="md">
            <div class="metric-tile">
              <span class="metric-label">Crisis Intercepts</span>
              <span class="metric-value metric-value--crisis">{telemetry.crisisIntercept}</span>
            </div>
          </SurfaceCard>
        </div>

        <SurfaceCard tone="elevated" padding="sm">
          <div class="mod-counts-row">
            <span class="mod-counts-label">MODERATOR RESOLUTIONS (24H)</span>
            <div class="mod-counts-pills">
              <Badge tone="qiyam" mono>APPROVE: {telemetry.modApprove}</Badge>
              <Badge tone="crisis" mono>REMOVE: {telemetry.modRemove}</Badge>
              <Badge tone="crisis" mono>CRISIS HOLD: {telemetry.modCrisisHold}</Badge>
            </div>
          </div>
        </SurfaceCard>
      </section>
    {/if}

    {#if controls}
      <ShardControlsPanel {controls} {isAuditor} onconfirm={handleControlConfirm} />
    {/if}

    <AuditLogSection
      items={auditItems}
      {nextCursor}
      {loadingMore}
      {shardFilter}
      {decisionFilter}
      onfilterchange={handleFilterChange}
      onrefresh={loadPage}
      onloadmore={loadMoreAudit}
    />
  {/if}
</OpsShell>

<ToastRegion message={toastMessage} tone={toastTone} />

<style>
  .telemetry-section,
  .loading-stack {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .section-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .section-title {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.32rem;
    font-weight: 400;
    color: var(--fg-primary);
  }

  .window-label {
    font-family: var(--font-mono);
    font-size: 0.72rem;
    color: var(--fg-muted);
    overflow-wrap: anywhere;
  }

  .telemetry-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
  }

  .metric-tile {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .metric-label {
    font-family: var(--font-mono);
    font-size: 0.72rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--fg-muted);
  }

  .metric-value {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 1.75rem;
    font-weight: 500;
    line-height: 1.1;
  }

  .metric-value--qiyam {
    color: var(--qiyam);
  }

  .metric-value--guidance {
    color: var(--guidance);
  }

  .metric-value--accent {
    color: var(--accent);
  }

  .metric-value--crisis {
    color: var(--crisis);
  }

  .mod-counts-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .mod-counts-label {
    font-family: var(--font-mono);
    font-size: 0.72rem;
    letter-spacing: 0.08em;
    color: var(--fg-secondary);
  }

  .mod-counts-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .state-box {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
  }

  .state-copy {
    margin: 0;
    color: var(--fg-secondary);
  }

  .skeleton-tile {
    height: 64px;
    border-radius: var(--radius-chip);
    background-color: var(--bg-subtle);
  }

  @media (max-width: 900px) {
    .telemetry-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (max-width: 389px) {
    .telemetry-grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
