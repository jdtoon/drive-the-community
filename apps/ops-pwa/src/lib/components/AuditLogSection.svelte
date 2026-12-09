<script lang="ts">
import type { AuditDecision, AuditEvent, RegionShard } from "@final-third/rpc-types";
import { Badge, Button, SurfaceCard } from "@final-third/ui";

export type ShardFilter = "all" | RegionShard;
export type DecisionFilter = "all" | AuditDecision;

interface Props {
  items: readonly AuditEvent[];
  nextCursor: string | null;
  loadingMore: boolean;
  shardFilter: ShardFilter;
  decisionFilter: DecisionFilter;
  onfilterchange: (shard: ShardFilter, decision: DecisionFilter) => void;
  onrefresh: () => void;
  onloadmore: () => void;
}

const SHARD_OPTIONS: readonly { readonly value: ShardFilter; readonly label: string }[] = [
  { value: "all", label: "All Shards" },
  { value: "emea", label: "EMEA" },
  { value: "apac", label: "APAC" },
  { value: "americas", label: "AMERICAS" },
];

const DECISION_OPTIONS: readonly { readonly value: DecisionFilter; readonly label: string }[] = [
  { value: "all", label: "All Decisions" },
  { value: "approved", label: "Approved" },
  { value: "soft_rejected", label: "Soft-Rejected" },
  { value: "flagged_review", label: "Held for Review" },
  { value: "crisis_intercept", label: "Crisis Intercept" },
  { value: "approve", label: "Mod Approve" },
  { value: "remove", label: "Mod Remove" },
  { value: "confirm_crisis_hold", label: "Mod Crisis Hold" },
  { value: "control_change", label: "Control Change" },
];

let {
  items,
  nextCursor,
  loadingMore,
  shardFilter,
  decisionFilter,
  onfilterchange,
  onrefresh,
  onloadmore,
}: Props = $props();

function decisionBadgeTone(decision: AuditDecision): "qiyam" | "guidance" | "crisis" | "ops" {
  switch (decision) {
    case "approved":
    case "approve":
      return "qiyam";
    case "soft_rejected":
    case "flagged_review":
      return "guidance";
    case "crisis_intercept":
    case "confirm_crisis_hold":
    case "remove":
      return "crisis";
    case "control_change":
      return "ops";
  }
}
</script>

<section class="audit-section" aria-labelledby="audit-heading">
  <div class="section-head">
    <h2 id="audit-heading" class="section-title">
      Immutable Audit Log (SHA-256 Fingerprints Only)
    </h2>
    <Button variant="secondary" onclick={onrefresh}>Refresh</Button>
  </div>

  <SurfaceCard tone="elevated" padding="sm">
    <div class="audit-filters">
      <label class="select-field">
        <span>Shard</span>
        <select
          value={shardFilter}
          onchange={(e) => onfilterchange(e.currentTarget.value as ShardFilter, decisionFilter)}
        >
          {#each SHARD_OPTIONS as opt (opt.value)}
            <option value={opt.value}>{opt.label}</option>
          {/each}
        </select>
      </label>

      <label class="select-field">
        <span>Decision</span>
        <select
          value={decisionFilter}
          onchange={(e) => onfilterchange(shardFilter, e.currentTarget.value as DecisionFilter)}
        >
          {#each DECISION_OPTIONS as opt (opt.value)}
            <option value={opt.value}>{opt.label}</option>
          {/each}
        </select>
      </label>
    </div>
  </SurfaceCard>

  {#if items.length === 0}
    <SurfaceCard tone="card" reticle={true} padding="lg">
      <div class="state-box">
        <Badge tone="neutral" mono>ZERO EVENTS</Badge>
        <p class="state-copy">No guardrail events recorded in this 24-hour window.</p>
      </div>
    </SurfaceCard>
  {:else}
    <SurfaceCard tone="card" padding="sm">
      <div class="audit-table-wrap">
        <table class="audit-table">
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Actor</th>
              <th>Decision</th>
              <th>Reason Code</th>
              <th>Rule / Model</th>
              <th>Shard</th>
              <th>SHA-256 Fingerprint</th>
            </tr>
          </thead>
          <tbody>
            {#each items as evt (evt.eventId)}
              <tr>
                <td class="mono-cell">{evt.timestamp}</td>
                <td><Badge tone="neutral" mono>{evt.actorType}</Badge></td>
                <td><Badge tone={decisionBadgeTone(evt.decision)} mono>{evt.decision}</Badge></td>
                <td>{evt.reasonCode}</td>
                <td class="mono-cell">{evt.ruleOrModelVersion}</td>
                <td><Badge tone="ops" mono>{evt.shard}</Badge></td>
                <td class="mono-cell hash-cell">{evt.textSha256}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>

      <div class="audit-cards">
        {#each items as evt (evt.eventId)}
          <article class="audit-card-item">
            <div class="audit-card-item__top">
              <Badge tone={decisionBadgeTone(evt.decision)} mono>{evt.decision}</Badge>
              <Badge tone="ops" mono>{evt.shard}</Badge>
              <Badge tone="neutral" mono>{evt.actorType}</Badge>
            </div>
            <div class="audit-card-item__line">
              <strong>Reason:</strong> {evt.reasonCode} ·
              <span class="mono-cell">{evt.ruleOrModelVersion}</span>
            </div>
            <div class="audit-card-item__line mono-cell">{evt.timestamp}</div>
            <div class="audit-card-item__line mono-cell hash-cell">sha256:{evt.textSha256}</div>
          </article>
        {/each}
      </div>
    </SurfaceCard>

    {#if nextCursor}
      <div class="load-more-row">
        <Button variant="secondary" loading={loadingMore} onclick={onloadmore}>
          Load Older Audit Events
        </Button>
      </div>
    {/if}
  {/if}
</section>

<style>
  .audit-section {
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

  .audit-filters {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: flex-end;
  }

  .select-field {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 180px;
    flex: 1 1 180px;
  }

  .select-field span {
    font-family: var(--font-mono);
    font-size: 0.7rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--fg-muted);
  }

  .select-field select {
    min-height: 44px;
    padding: 8px 10px;
    border-radius: var(--radius-input);
    border: 1px solid var(--border-interactive);
    background-color: var(--bg-card);
    color: var(--fg-primary);
    font-family: var(--font-sans);
    font-size: 0.88rem;
  }

  .audit-table-wrap {
    width: 100%;
    overflow-x: auto;
  }

  .audit-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.84rem;
  }

  .audit-table th,
  .audit-table td {
    padding: 10px 8px;
    border-bottom: 1px solid var(--border-subtle);
    text-align: left;
    vertical-align: middle;
  }

  .audit-table th {
    font-family: var(--font-mono);
    font-size: 0.7rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--fg-muted);
  }

  .mono-cell {
    font-family: var(--font-mono);
    font-size: 0.76rem;
    color: var(--fg-secondary);
  }

  .hash-cell {
    max-width: 220px;
    overflow-wrap: anywhere;
  }

  .audit-cards {
    display: none;
    flex-direction: column;
    gap: 10px;
  }

  .audit-card-item {
    padding: 12px;
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-input);
    background-color: var(--bg-elevated);
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .audit-card-item__top {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .audit-card-item__line {
    font-size: 0.82rem;
    color: var(--fg-secondary);
    overflow-wrap: anywhere;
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

  .load-more-row {
    display: flex;
    justify-content: center;
  }

  @media (max-width: 767px) {
    .audit-table-wrap {
      display: none;
    }

    .audit-cards {
      display: flex;
    }
  }

  @media (max-width: 389px) {
    .select-field {
      min-width: 0;
      flex-basis: 100%;
    }
  }
</style>
