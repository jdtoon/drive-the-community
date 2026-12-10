<script lang="ts">
import type { MyDuaReceiptSummary } from "@final-third/rpc-types";
import { Button, SurfaceCard } from "@final-third/ui";
import { onMount } from "svelte";
import DeleteReceiptModal from "$lib/components/DeleteReceiptModal.svelte";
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
    shellStatus.offline = offline;
  }

  const storage = getDeviceStorage();
  const fragment = window.location.hash;
  if (fragment.includes("import=")) {
    const imported = parseImportFragment(fragment);
    if (imported !== null) {
      saveReceipt(storage, imported, new Date());
      liveAnnouncement = "Dua imported.";
    } else {
      importError = "That link doesn't work. Copy the full link.";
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
    importError = "Paste the full link.";
    return;
  }
  const storage = getDeviceStorage();
  saveReceipt(storage, parsed, new Date());
  receipts = [...loadReceipts(storage)];
  importInput = "";
  liveAnnouncement = "Dua imported.";
  await refreshLiveCounts(receipts);
}

async function handleCopyLink(receipt: StoredReceipt): Promise<void> {
  const link = buildReceiptLink(window.location.origin, receipt);
  try {
    await navigator.clipboard.writeText(link);
    liveAnnouncement = "Copied. Keep this link to yourself.";
  } catch {
    liveAnnouncement = "Couldn't copy the link.";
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
  liveAnnouncement = "Dua deleted.";
}
</script>

<svelte:head>
  <title>My Duas — Thuluth</title>
</svelte:head>

<section class="receipts-page" aria-label="My Duas">
  <h1 class="page-title">My Duas</h1>

  {#if lookupError && !offline}
    <p class="status-note" role="status">{lookupError}</p>
  {/if}

  {#if receipts.length === 0}
    <div class="empty-card">
      <p class="empty-copy">No duas yet.</p>
      <a class="primary-link" href="/compose">Make dua</a>
    </div>
  {:else}
    <ul class="receipt-list">
      {#each receipts as receipt (receipt.duaId)}
        {@const live = liveByDuaId[receipt.duaId] ?? null}
        {@const expiry = formatRemainingTime(live?.expiresAt ?? receipt.expiresAt, now)}
        {@const isExpired = expiry.expired || live?.status === "expired" || live?.status === "removed"}
        <li class="receipt-item" data-dua-id={receipt.duaId}>
          <SurfaceCard tone="card" padding="md" as="article">
            <div class="receipt-card">
              <p class="receipt-text">{live?.text ?? receipt.previewSnippet}</p>

              <p class="receipt-stats" aria-busy={loading}>
                {live?.ameenCount ?? 0}
                {(live?.ameenCount ?? 0) === 1 ? "Ameen" : "Ameens"} ·
                {#if isExpired}
                  Ended
                {:else if live?.status === "flagged_review"}
                  Being checked
                {:else}
                  {expiry.label}
                {/if}
              </p>

              <div class="receipt-actions">
                <a
                  class="share-card-link"
                  href={`/share?ameens=${live?.ameenCount ?? 0}&city=${encodeURIComponent(live?.cityLabel ?? "Somewhere on Earth")}`}
                >
                  Share
                </a>
                <Button variant="ghost" onclick={() => handleCopyLink(receipt)}>Copy link</Button>
                <Button
                  variant="ghost"
                  disabled={offline}
                  onclick={() => {
                    deleteError = "";
                    deleteTarget = receipt;
                  }}
                >
                  Delete
                </Button>
              </div>
            </div>
          </SurfaceCard>
        </li>
      {/each}
    </ul>
  {/if}

  <details class="import" open={importError !== ""}>
    <summary>Import</summary>
    <form class="import-form" onsubmit={handleImportSubmit}>
      <div class="import-row">
        <input
          id="import-receipt-input"
          class="import-input"
          type="text"
          bind:value={importInput}
          placeholder="Paste link"
          aria-label="Dua link from another device"
          autocomplete="off"
          spellcheck="false"
        />
        <Button type="submit" variant="secondary">Import</Button>
      </div>
      {#if importError}
        <p class="inline-error" role="alert">{importError}</p>
      {/if}
    </form>
  </details>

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

  .page-title {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.62rem;
    font-weight: 400;
    line-height: 1.18;
    color: var(--fg-primary);
  }

  .import summary {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 0 4px;
    border-radius: var(--radius-button);
    color: var(--fg-muted);
    font-size: 0.875rem;
    cursor: pointer;
  }

  .import summary:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  .import-form {
    display: flex;
    flex-direction: column;
    gap: 8px;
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
    font-size: 0.875rem;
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

  .status-note {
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

  .receipt-text {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.24rem;
    line-height: 1.45;
    color: var(--fg-primary);
    overflow-wrap: anywhere;
  }

  .receipt-stats {
    margin: 0;
    font-size: 0.875rem;
    font-variant-numeric: tabular-nums;
    color: var(--fg-secondary);
  }

  .receipt-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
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
