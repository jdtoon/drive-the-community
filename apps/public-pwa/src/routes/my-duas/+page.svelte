<script lang="ts">
import type { MyDuaReceiptSummary } from "@final-third/rpc-types";
import { Badge, Button, SurfaceCard } from "@final-third/ui";
import { onMount } from "svelte";
import DeleteReceiptModal from "$lib/components/DeleteReceiptModal.svelte";
import { CATEGORY_LABELS } from "$lib/state/composer.js";
import {
  deleteMyDua,
  formatRemainingTime,
  lookupMyDuas,
  parseImportInput,
} from "$lib/state/my-duas.js";
import { getShellStatusContext } from "$lib/state/shell-context.js";
import {
  buildReceiptLink,
  getDeviceStorage,
  loadReceipts,
  maskReceiptToken,
  parseImportFragment,
  removeReceipt,
  type StoredReceipt,
  saveReceipt,
  sha256Hex,
} from "$lib/storage/receipts.js";

const shellStatus = getShellStatusContext();

let receipts = $state<StoredReceipt[]>([]);
let liveByDuaId = $state<Record<string, MyDuaReceiptSummary>>({});
let loading = $state(true);
let lookupError = $state("");
let offline = $state(false);
let liveAnnouncement = $state("");
let now = $state(new Date());

let importInput = $state("");
let importError = $state("");

let deleteTarget = $state<StoredReceipt | null>(null);
let deleteBusy = $state(false);
let deleteError = $state("");

async function refreshLiveCounts(currentReceipts: readonly StoredReceipt[]): Promise<void> {
  now = new Date();
  if (currentReceipts.length === 0) {
    liveByDuaId = {};
    loading = false;
    return;
  }
  loading = true;
  lookupError = "";
  const outcome = await lookupMyDuas(fetch, currentReceipts, sha256Hex);
  loading = false;
  if (outcome.kind === "error") {
    lookupError = outcome.message;
    return;
  }
  const map: Record<string, MyDuaReceiptSummary> = {};
  for (const item of outcome.items) {
    map[item.duaId] = item;
  }
  liveByDuaId = map;
}

onMount(() => {
  offline = typeof navigator !== "undefined" ? !navigator.onLine : false;
  if (shellStatus) {
    shellStatus.modeBadge = "MY RECEIPTS";
    shellStatus.modeTone = "neutral";
    shellStatus.offline = offline;
  }

  const storage = getDeviceStorage();
  const fragment = window.location.hash;
  if (fragment.includes("import=")) {
    const imported = parseImportFragment(fragment);
    if (imported !== null) {
      saveReceipt(storage, imported, new Date());
      liveAnnouncement = "Private receipt imported to this device.";
    } else {
      importError = "That receipt link could not be read. Check that the full link was copied.";
    }
    window.history.replaceState(null, "", window.location.pathname);
  }

  receipts = [...loadReceipts(storage)];
  void refreshLiveCounts(receipts);

  const syncOnline = () => {
    offline = !navigator.onLine;
    if (shellStatus) shellStatus.offline = offline;
    if (!offline) {
      void refreshLiveCounts(receipts);
    }
  };
  window.addEventListener("online", syncOnline);
  window.addEventListener("offline", syncOnline);
  return () => {
    window.removeEventListener("online", syncOnline);
    window.removeEventListener("offline", syncOnline);
  };
});

async function handleImportSubmit(event: SubmitEvent): Promise<void> {
  event.preventDefault();
  importError = "";
  const parsed = parseImportInput(importInput);
  if (parsed === null) {
    importError = "Paste a full private receipt link (#import=…) to import it.";
    return;
  }
  const storage = getDeviceStorage();
  saveReceipt(storage, parsed, new Date());
  receipts = [...loadReceipts(storage)];
  importInput = "";
  liveAnnouncement = "Private receipt imported to this device.";
  await refreshLiveCounts(receipts);
}

async function handleCopyLink(receipt: StoredReceipt): Promise<void> {
  const link = buildReceiptLink(window.location.origin, receipt);
  try {
    await navigator.clipboard.writeText(link);
    liveAnnouncement = "Private receipt link copied. Keep it somewhere only you can see.";
  } catch {
    liveAnnouncement = "Could not copy automatically. Your receipt remains saved on this device.";
  }
}

async function handleConfirmDelete(): Promise<void> {
  if (!deleteTarget || deleteBusy) return;
  deleteBusy = true;
  deleteError = "";
  const target = deleteTarget;
  const receiptHash = await sha256Hex(target.receiptToken);
  const outcome = await deleteMyDua(fetch, target.duaId, receiptHash);
  deleteBusy = false;

  if (outcome.kind === "error") {
    deleteError = outcome.message;
    return;
  }

  const storage = getDeviceStorage();
  removeReceipt(storage, target.duaId);
  receipts = receipts.filter((r) => r.duaId !== target.duaId);
  const nextLive = { ...liveByDuaId };
  delete nextLive[target.duaId];
  liveByDuaId = nextLive;
  deleteTarget = null;
  liveAnnouncement = "Dua permanently deleted from the night watch and this device.";
}

function categoryLabel(category: string): string {
  return CATEGORY_LABELS[category as keyof typeof CATEGORY_LABELS] ?? category;
}
</script>

<svelte:head>
  <title>My Private Receipts — The Final Third</title>
</svelte:head>

<section class="receipts-page" aria-label="My Private Duas and Receipts">
  <header class="page-head">
    <div class="head-meta">
      <Badge tone="neutral" mono>ON-DEVICE ONLY</Badge>
      {#if offline}
        <Badge tone="guidance" mono>OFFLINE</Badge>
      {/if}
    </div>
    <h1 class="page-title">My Private Duas</h1>
    <p class="page-copy">
      Stored locally (SHA-256 hashed on server). Hard-delete anytime.
    </p>
  </header>

  <SurfaceCard tone="elevated" padding="md" as="section">
    <form class="import-form" onsubmit={handleImportSubmit}>
      <label class="import-label" for="import-receipt-input">
        Import private receipt link (<code>#import=…</code>)
      </label>
      <div class="import-row">
        <input
          id="import-receipt-input"
          class="import-input"
          type="text"
          bind:value={importInput}
          placeholder="Paste /my-duas#import=… link"
          autocomplete="off"
          spellcheck="false"
        />
        <Button type="submit" variant="secondary">Import Receipt</Button>
      </div>
      {#if importError}
        <p class="inline-error" role="alert">{importError}</p>
      {/if}
    </form>
  </SurfaceCard>

  {#if offline}
    <p class="status-note" role="status">
      Offline · Local receipts are still readable. Live Ameen counts refresh on reconnect.
    </p>
  {:else if lookupError}
    <p class="status-note" role="status">{lookupError}</p>
  {/if}

  {#if loading && receipts.length > 0}
    <SurfaceCard tone="card" padding="md" as="div">
      <p class="loading-copy" aria-busy="true">Refreshing live Ameen counts…</p>
    </SurfaceCard>
  {/if}

  {#if receipts.length === 0}
    <SurfaceCard tone="card" reticle padding="lg" as="article">
      <div class="empty-card">
        <h2 class="empty-title">No active private receipts on this device yet.</h2>
        <p class="empty-copy">
          When you send an anonymous dua, its private receipt is saved only on this device so you
          can watch Ameens arrive or delete it anytime.
        </p>
        <a class="primary-link" href="/compose">Send a Private Dua</a>
      </div>
    </SurfaceCard>
  {:else}
    <ul class="receipt-list">
      {#each receipts as receipt (receipt.duaId)}
        {@const live = liveByDuaId[receipt.duaId] ?? null}
        {@const expiry = formatRemainingTime(live?.expiresAt ?? receipt.expiresAt, now)}
        {@const isExpired = expiry.expired || live?.status === "expired" || live?.status === "removed"}
        <li class="receipt-item" data-dua-id={receipt.duaId}>
          <SurfaceCard tone="card" reticle padding="md" as="article">
            <div class="receipt-card">
              <div class="receipt-top">
                <div class="receipt-badges">
                  <Badge tone="neutral" mono>{categoryLabel(receipt.category)}</Badge>
                  {#if isExpired}
                    <Badge tone="guidance" mono>EXPIRED</Badge>
                  {:else if live?.status === "flagged_review"}
                    <Badge tone="guidance" mono>BRIEF REVIEW</Badge>
                  {:else}
                    <Badge tone="qiyam" mono>{expiry.label}</Badge>
                  {/if}
                </div>
                <span class="receipt-token">{maskReceiptToken(receipt.receiptToken)}</span>
              </div>

              <p class="receipt-text">“{live?.text ?? receipt.previewSnippet}”</p>

              <div class="receipt-stats">
                <span class="stat-pill">
                  <strong>{live?.ameenCount ?? 0}</strong>
                  {(live?.ameenCount ?? 0) === 1 ? "Ameen" : "Ameens"}
                </span>
                <span class="stat-pill">
                  <strong>{live?.citiesReached ?? 0}</strong>
                  {(live?.citiesReached ?? 0) === 1 ? "city reached" : "cities reached"}
                </span>
                {#if live?.cityLabel}
                  <span class="stat-city">{live.cityLabel}</span>
                {/if}
              </div>

              <div class="receipt-actions">
                <Button variant="secondary" onclick={() => handleCopyLink(receipt)}>
                  Copy Receipt Link
                </Button>
                <a
                  class="share-card-link"
                  href={`/share?ameens=${live?.ameenCount ?? 0}&city=${encodeURIComponent(live?.cityLabel ?? "Somewhere on Earth")}`}
                >
                  Share Card
                </a>
                <Button
                  variant="danger"
                  disabled={offline}
                  onclick={() => {
                    deleteError = "";
                    deleteTarget = receipt;
                  }}
                >
                  Delete Now
                </Button>
              </div>
            </div>
          </SurfaceCard>
        </li>
      {/each}
    </ul>
  {/if}

  <p class="live-region" aria-live="polite">{liveAnnouncement}</p>
</section>

<DeleteReceiptModal
  open={deleteTarget !== null}
  busy={deleteBusy}
  previewSnippet={deleteTarget?.previewSnippet ?? ""}
  errorMessage={deleteError}
  onClose={() => {
    deleteTarget = null;
  }}
  onConfirm={handleConfirmDelete}
/>

<style>
  .receipts-page {
    max-width: 640px;
    width: 100%;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .page-head {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .head-meta {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .page-title {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.62rem;
    font-weight: 400;
    line-height: 1.18;
    color: var(--fg-primary);
  }

  .page-copy {
    margin: 0;
    font-size: 0.88rem;
    color: var(--fg-secondary);
  }

  .import-form {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .import-label {
    font-size: 0.82rem;
    color: var(--fg-secondary);
  }

  .import-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .import-input {
    flex: 1 1 200px;
    min-width: 0;
    min-height: 44px;
    padding: 10px 12px;
    border-radius: var(--radius-input);
    border: 1px solid var(--border-interactive);
    background-color: var(--bg-canvas);
    color: var(--fg-primary);
    font-family: var(--font-mono);
    font-size: 0.82rem;
  }

  .import-input:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  .inline-error {
    margin: 0;
    font-size: 0.82rem;
    color: var(--crisis);
  }

  .status-note,
  .loading-copy {
    margin: 0;
    font-size: 0.84rem;
    color: var(--fg-muted);
  }

  .empty-card {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }

  .empty-title {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.42rem;
    font-weight: 400;
    color: var(--fg-primary);
  }

  .empty-copy {
    margin: 0;
    font-size: 0.9rem;
    line-height: 1.55;
    color: var(--fg-secondary);
  }

  .primary-link {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    padding: 10px 16px;
    border-radius: var(--radius-button);
    border: 1px solid var(--accent);
    background-color: var(--accent);
    color: var(--on-accent);
    font-size: 0.875rem;
    font-weight: 600;
    text-decoration: none;
  }

  .receipt-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .receipt-card {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .receipt-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
  }

  .receipt-badges {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
  }

  .receipt-token {
    font-family: var(--font-mono);
    font-size: 0.74rem;
    color: var(--fg-muted);
  }

  .receipt-text {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.24rem;
    line-height: 1.45;
    color: var(--fg-primary);
    overflow-wrap: anywhere;
  }

  .receipt-stats {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 12px;
    font-family: var(--font-mono);
    font-size: 0.78rem;
    font-variant-numeric: tabular-nums;
    color: var(--fg-secondary);
  }

  .stat-pill strong {
    color: var(--qiyam);
    font-weight: 600;
  }

  .stat-city {
    color: var(--fg-muted);
  }

  .receipt-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    padding-top: 8px;
    border-top: 1px solid var(--border-subtle);
  }

  .share-card-link {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    padding: 10px 14px;
    border-radius: var(--radius-button);
    border: 1px solid var(--border-interactive);
    background-color: var(--bg-subtle);
    color: var(--accent);
    font-size: 0.875rem;
    font-weight: 600;
    text-decoration: none;
  }

  .share-card-link:hover {
    border-color: var(--accent);
  }

  .share-card-link:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  .live-region {
    margin: 0;
    min-height: 1.2em;
    font-size: 0.84rem;
    color: var(--qiyam);
  }
</style>
