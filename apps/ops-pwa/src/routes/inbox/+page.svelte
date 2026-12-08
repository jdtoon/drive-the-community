<script lang="ts">
import type {
  ModerationResolution,
  OpsSessionResponse,
  RegionShard,
  ReviewQueueItem,
} from "@final-third/rpc-types";
import { Badge, Button, ModalDialog, SurfaceCard, ToastRegion } from "@final-third/ui";
import { onMount } from "svelte";
import {
  OFFLINE_BLOCKED_MESSAGE,
  opsClient,
  purgeOpsServiceWorkerCaches,
} from "$lib/api/ops-client";
import AccessGate from "$lib/components/AccessGate.svelte";
import OpsShell from "$lib/components/OpsShell.svelte";
import QueueItemCard from "$lib/components/QueueItemCard.svelte";

type ShardFilter = "all" | RegionShard;
type InboxStatus =
  | { readonly kind: "loading" }
  | { readonly kind: "ready" }
  | {
      readonly kind: "blocked";
      readonly gate: "unauthorized" | "forbidden" | "offline";
      readonly message: string;
    }
  | { readonly kind: "error"; readonly message: string };

interface PendingActionModal {
  readonly item: ReviewQueueItem;
  readonly resolution: ModerationResolution;
}

const SHARD_OPTIONS: readonly { readonly value: ShardFilter; readonly label: string }[] = [
  { value: "all", label: "All Shards" },
  { value: "emea", label: "EMEA" },
  { value: "apac", label: "APAC" },
  { value: "americas", label: "AMERICAS" },
];

let status = $state<InboxStatus>({ kind: "loading" });
let session = $state<OpsSessionResponse | null>(null);
let items = $state<ReviewQueueItem[]>([]);
let nextCursor = $state<string | null>(null);
let shardFilter = $state<ShardFilter>("all");
let loadingMore = $state(false);

let modalState = $state<PendingActionModal | null>(null);
let reasonNote = $state("");
let submittingDecision = $state(false);
let modalError = $state<string | null>(null);

let toastMessage = $state<string | null>(null);
let toastTone = $state<"accent" | "qiyam" | "guidance" | "crisis">("accent");

function announce(message: string, tone: "accent" | "qiyam" | "guidance" | "crisis" = "accent") {
  toastMessage = message;
  toastTone = tone;
}

function clearSensitiveState() {
  items = [];
  nextCursor = null;
  modalState = null;
  reasonNote = "";
}

async function loadInbox(cursor?: string) {
  if (!cursor) {
    status = { kind: "loading" };
  } else {
    loadingMore = true;
  }

  const sessionRes = session ? null : await opsClient.fetchSession();
  if (sessionRes) {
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
      loadingMore = false;
      return;
    } else {
      clearSensitiveState();
      status = { kind: "error", message: sessionRes.message };
      loadingMore = false;
      return;
    }
  }

  const queueRes = await opsClient.fetchQueue({
    ...(shardFilter !== "all" ? { shard: shardFilter } : {}),
    status: "pending",
    limit: 25,
    ...(cursor ? { cursor } : {}),
  });

  loadingMore = false;

  switch (queueRes.kind) {
    case "ok":
      items = cursor ? [...items, ...queueRes.data.items] : queueRes.data.items;
      nextCursor = queueRes.data.nextCursor;
      status = { kind: "ready" };
      return;
    case "unauthorized":
    case "forbidden":
    case "offline":
      clearSensitiveState();
      status = { kind: "blocked", gate: queueRes.kind, message: queueRes.message };
      return;
    case "error":
      status = { kind: "error", message: queueRes.message };
      return;
  }
}

function selectShard(next: ShardFilter) {
  shardFilter = next;
  void loadInbox();
}

function openDecisionModal(item: ReviewQueueItem, resolution: ModerationResolution) {
  modalState = { item, resolution };
  reasonNote = "";
  modalError = null;
}

function closeModal() {
  if (submittingDecision) return;
  modalState = null;
  reasonNote = "";
  modalError = null;
}

function resolutionLabel(resolution: ModerationResolution): string {
  switch (resolution) {
    case "approve":
      return "Approve to Night Watch";
    case "remove":
      return "Remove & Scrub";
    case "confirm_crisis_hold":
      return "Confirm Crisis Hold";
  }
}

async function confirmDecision() {
  if (!modalState) return;
  const trimmedNote = reasonNote.trim();
  if (trimmedNote.length < 5) {
    modalError = "Reason note must be at least 5 characters.";
    return;
  }

  submittingDecision = true;
  modalError = null;

  const { item, resolution } = modalState;
  const result = await opsClient.submitModDecision(item.id, {
    duaId: item.duaId,
    shard: item.shard,
    resolution,
    reasonNote: trimmedNote,
  });

  submittingDecision = false;

  switch (result.kind) {
    case "ok":
      items = items.filter((entry) => entry.id !== item.id);
      modalState = null;
      reasonNote = "";
      announce(
        `Audit event recorded — item ${item.duaId} resolved (${resolutionLabel(resolution)}).`,
        "qiyam",
      );
      return;
    case "unauthorized":
    case "offline":
      clearSensitiveState();
      session = null;
      status = { kind: "blocked", gate: result.kind, message: result.message };
      return;
    case "forbidden":
      modalError = result.message;
      announce(result.message, "crisis");
      return;
    case "error":
      if (result.status === 409) {
        items = items.filter((entry) => entry.id !== item.id);
        modalState = null;
        reasonNote = "";
        announce("Item was already resolved concurrently — queue refreshed.", "guidance");
        void loadInbox();
        return;
      }
      modalError = result.message;
      return;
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
      "Local queue cleared and Service Worker caches purged. Re-authenticate via Cloudflare Access.",
  };
  announce("Queue cleared and shell caches purged.", "qiyam");
}

onMount(() => {
  void loadInbox();

  const onOffline = () => {
    clearSensitiveState();
    status = { kind: "blocked", gate: "offline", message: OFFLINE_BLOCKED_MESSAGE };
  };
  const onOnline = () => {
    void loadInbox();
  };

  window.addEventListener("offline", onOffline);
  window.addEventListener("online", onOnline);
  return () => {
    window.removeEventListener("offline", onOffline);
    window.removeEventListener("online", onOnline);
  };
});

const isAuditor = $derived(session?.role === "auditor");
const trimmedNoteLen = $derived(reasonNote.trim().length);
</script>

<svelte:head>
  <title>Adab Review Inbox · Final Third Ops</title>
</svelte:head>

<OpsShell
  title="Adab Review Inbox"
  activeNav="inbox"
  {session}
  onsignout={handleSignOut}
>
  {#if status.kind === "blocked"}
    <AccessGate kind={status.gate} message={status.message} onretry={() => loadInbox()} />
  {:else}
    <SurfaceCard tone="elevated" padding="sm">
      <div class="filter-bar">
        <div class="filter-chips" role="group" aria-label="Filter queue by regional shard">
          {#each SHARD_OPTIONS as opt (opt.value)}
            <button
              type="button"
              class="filter-chip {shardFilter === opt.value ? 'filter-chip--active' : ''}"
              aria-pressed={shardFilter === opt.value}
              onclick={() => selectShard(opt.value)}
            >
              {opt.label}
            </button>
          {/each}
        </div>

        <div class="filter-meta">
          <Badge tone="accent" mono>{items.length} PENDING</Badge>
          <Button variant="secondary" onclick={() => loadInbox()}>Refresh</Button>
        </div>
      </div>
    </SurfaceCard>

    {#if status.kind === "loading"}
      <div class="queue-list" aria-busy="true">
        {#each [1, 2] as idx (idx)}
          <SurfaceCard padding="md">
            <div class="skeleton-row">
              <span class="skeleton-line skeleton-line--short"></span>
              <span class="skeleton-line"></span>
              <span class="skeleton-line skeleton-line--mid"></span>
            </div>
          </SurfaceCard>
        {/each}
      </div>
    {:else if status.kind === "error"}
      <SurfaceCard tone="card" reticle={true} padding="lg">
        <div class="state-box">
          <Badge tone="crisis" mono>QUEUE LOAD ERROR</Badge>
          <p class="state-copy">{status.message}</p>
          <Button variant="primary" onclick={() => loadInbox()}>Try Again</Button>
        </div>
      </SurfaceCard>
    {:else if items.length === 0}
      <SurfaceCard tone="card" reticle={true} padding="lg">
        <div class="state-box">
          <Badge tone="qiyam" mono>INBOX CLEAR</Badge>
          <p class="state-copy">
            Adab review inbox is clear — no borderline items awaiting review.
          </p>
        </div>
      </SurfaceCard>
    {:else}
      <div class="queue-list">
        {#each items as item (item.id)}
          <QueueItemCard {item} {isAuditor} ondecide={openDecisionModal} />
        {/each}
      </div>

      {#if nextCursor}
        <div class="load-more-row">
          <Button
            variant="secondary"
            loading={loadingMore}
            onclick={() => loadInbox(nextCursor ?? undefined)}
          >
            Load More Pending Items
          </Button>
        </div>
      {/if}
    {/if}
  {/if}
</OpsShell>

<ModalDialog
  open={modalState !== null}
  title={modalState ? resolutionLabel(modalState.resolution) : "Confirm Decision"}
  description={modalState
    ? `Record an immutable moderator decision for ${modalState.item.duaId} (${modalState.item.shard.toUpperCase()}). Pending preview text will be scrubbed to [resolved].`
    : undefined}
  onclose={closeModal}
>
  {#if modalState}
    <div class="modal-summary">
      <Badge tone="neutral" mono>{modalState.item.reasonCode}</Badge>
      <p class="modal-preview">{modalState.item.text}</p>
    </div>

    <label class="modal-label" for="mod-reason-note">
      Mandatory Moderator Reason Note (minimum 5 characters)
    </label>
    <textarea
      id="mod-reason-note"
      class="modal-textarea"
      rows="3"
      maxlength="500"
      bind:value={reasonNote}
      placeholder="Explain why this item is approved, removed, or held..."
    ></textarea>
    <div class="modal-counter">
      <span>{trimmedNoteLen} / 500 characters</span>
      <span>{trimmedNoteLen >= 5 ? "Ready" : "Need 5+ chars"}</span>
    </div>

    {#if modalError}
      <p class="modal-error" role="alert">{modalError}</p>
    {/if}
  {/if}

  {#snippet actions()}
    <Button variant="ghost" disabled={submittingDecision} onclick={closeModal}>Cancel</Button>
    <Button
      variant={modalState?.resolution === "confirm_crisis_hold" ? "danger" : "primary"}
      loading={submittingDecision}
      disabled={trimmedNoteLen < 5}
      onclick={confirmDecision}
    >
      Confirm Decision
    </Button>
  {/snippet}
</ModalDialog>

<ToastRegion message={toastMessage} tone={toastTone} />

<style>
  .filter-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .filter-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .filter-chip {
    min-height: 44px;
    padding: 8px 14px;
    border-radius: var(--radius-button);
    border: 1px solid var(--border-subtle);
    background-color: var(--bg-card);
    color: var(--fg-secondary);
    font-family: var(--font-sans);
    font-size: 0.84rem;
    font-weight: 500;
    cursor: pointer;
  }

  .filter-chip:hover {
    color: var(--fg-primary);
    border-color: var(--border-interactive);
  }

  .filter-chip--active {
    background-color: var(--bg-subtle);
    color: var(--accent);
    border-color: var(--accent);
  }

  .filter-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }

  .queue-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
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

  .skeleton-row {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .skeleton-line {
    display: block;
    height: 14px;
    width: 100%;
    border-radius: var(--radius-chip);
    background-color: var(--bg-subtle);
  }

  .skeleton-line--short {
    width: 36%;
  }

  .skeleton-line--mid {
    width: 68%;
  }

  .load-more-row {
    display: flex;
    justify-content: center;
  }

  .modal-summary {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
    padding: 10px;
    border-radius: var(--radius-input);
    background-color: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
  }

  .modal-preview {
    margin: 0;
    font-size: 0.9rem;
    color: var(--fg-primary);
    overflow-wrap: anywhere;
  }

  .modal-label {
    font-size: 0.84rem;
    font-weight: 500;
    color: var(--fg-secondary);
  }

  .modal-textarea {
    width: 100%;
    min-height: 88px;
    padding: 10px 12px;
    border-radius: var(--radius-input);
    border: 1px solid var(--border-interactive);
    background-color: var(--bg-elevated);
    color: var(--fg-primary);
    font-family: var(--font-sans);
    font-size: 0.9rem;
    resize: vertical;
  }

  .modal-counter {
    display: flex;
    justify-content: space-between;
    font-family: var(--font-mono);
    font-size: 0.72rem;
    color: var(--fg-muted);
  }

  .modal-error {
    margin: 0;
    font-size: 0.84rem;
    color: var(--crisis);
  }
</style>
