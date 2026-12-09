<script lang="ts">
import type {
  AuditEvent,
  OpsSessionResponse,
  RegionControlsSnapshot,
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

type ShowcaseStatus =
  | { readonly kind: "loading" }
  | { readonly kind: "ready" }
  | {
      readonly kind: "blocked";
      readonly gate: "unauthorized" | "forbidden" | "offline";
      readonly message: string;
    }
  | { readonly kind: "error"; readonly message: string };

let status = $state<ShowcaseStatus>({ kind: "loading" });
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

function clearSensitiveState() {
  telemetry = null;
  controls = null;
  auditItems = [];
  nextCursor = null;
}

async function loadShowcase() {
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
  void loadShowcase();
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
  toastMessage = res.message;
  toastTone = "crisis";
}

async function noopReadOnlyControl(): Promise<string | null> {
  return "Read-only Judge Audit Showcase: write operations are forbidden.";
}

async function handleSignOut() {
  clearSensitiveState();
  session = null;
  await purgeOpsServiceWorkerCaches();
  status = {
    kind: "blocked",
    gate: "unauthorized",
    message:
      "Local showcase state cleared and Service Worker caches purged. Re-authenticate via Cloudflare Access.",
  };
  toastMessage = "Showcase cleared and shell caches purged.";
  toastTone = "qiyam";
}

onMount(() => {
  void loadShowcase();

  const onOffline = () => {
    clearSensitiveState();
    status = { kind: "blocked", gate: "offline", message: OFFLINE_BLOCKED_MESSAGE };
  };
  const onOnline = () => {
    void loadShowcase();
  };

  window.addEventListener("offline", onOffline);
  window.addEventListener("online", onOnline);
  return () => {
    window.removeEventListener("offline", onOffline);
    window.removeEventListener("online", onOnline);
  };
});
</script>

<svelte:head>
  <title>Judge Audit Showcase · Final Third Ops</title>
</svelte:head>

<OpsShell
  title="Judge Audit Showcase"
  activeNav="showcase"
  {session}
  onsignout={handleSignOut}
>
  <SurfaceCard tone="elevated" reticle={true} padding="md">
    <div class="showcase-intro">
      <div class="showcase-intro__badges">
        <Badge tone="guidance" mono>READ-ONLY SHOWCASE</Badge>
        <Badge tone="ops" mono>ZERO WRITE PRIVILEGES</Badge>
        <Badge tone="qiyam" mono>SHA-256 ONLY · ZERO PLAINTEXT</Badge>
      </div>
      <p class="showcase-intro__copy">
        Inspect live anonymized AI Adab Guardian telemetry, per-region guardrail states, and the
        append-only audit trail. Every write control is hidden here and enforced as
        <code>403 FORBIDDEN</code> at <code>ops-gateway</code> for the <code>auditor</code> role.
      </p>
    </div>
  </SurfaceCard>

  {#if status.kind === "blocked"}
    <AccessGate kind={status.gate} message={status.message} onretry={loadShowcase} />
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
        <Badge tone="crisis" mono>SHOWCASE ERROR</Badge>
        <p class="state-copy">{status.message}</p>
        <Button variant="primary" onclick={loadShowcase}>Try Again</Button>
      </div>
    </SurfaceCard>
  {:else}
    {#if telemetry}
      <section class="telemetry-section" aria-labelledby="showcase-telemetry-heading">
        <div class="section-head">
          <h2 id="showcase-telemetry-heading" class="section-title">
            Anonymized 24-Hour AI Guardian Metrics
          </h2>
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
      </section>
    {/if}

    {#if controls}
      <ShardControlsPanel {controls} isAuditor={true} onconfirm={noopReadOnlyControl} />
    {/if}

    <AuditLogSection
      items={auditItems}
      {nextCursor}
      {loadingMore}
      {shardFilter}
      {decisionFilter}
      onfilterchange={handleFilterChange}
      onrefresh={loadShowcase}
      onloadmore={loadMoreAudit}
    />
  {/if}
</OpsShell>

<ToastRegion message={toastMessage} tone={toastTone} />

<style>
  .showcase-intro {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .showcase-intro__badges {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .showcase-intro__copy {
    margin: 0;
    font-size: 0.9rem;
    line-height: 1.5;
    color: var(--fg-secondary);
  }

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
