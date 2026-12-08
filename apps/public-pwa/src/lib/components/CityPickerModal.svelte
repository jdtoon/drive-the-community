<script lang="ts">
import { CURATED_WORLD_CITIES, type CuratedCity, type ShardRegion } from "@final-third/solar-math";
import { Badge, ModalDialog } from "@final-third/ui";
import { groupCitiesByRegion } from "$lib/state/horizon.js";

interface Props {
  open: boolean;
  selectedCityId: string;
  onSelectCity: (city: CuratedCity) => void;
  onClose: () => void;
}

let { open, selectedCityId, onSelectCity, onClose }: Props = $props();

let query = $state("");

const REGION_META: readonly { readonly key: ShardRegion; readonly label: string }[] = [
  { key: "emea", label: "EMEA · Europe, Middle East & Africa" },
  { key: "apac", label: "APAC · Asia & Pacific" },
  { key: "americas", label: "AMERICAS · North & South America" },
];

const grouped = $derived(groupCitiesByRegion(CURATED_WORLD_CITIES, query));
const totalMatches = $derived(
  grouped.emea.length + grouped.apac.length + grouped.americas.length,
);

function handlePick(city: CuratedCity): void {
  onSelectCity(city);
  query = "";
  onClose();
}

function handleClose(): void {
  query = "";
  onClose();
}
</script>

<ModalDialog
  {open}
  title="Choose Your Coarse City"
  description="Used only to calculate tonight's Final Third solar window and regional band. Zero GPS or exact location."
  onclose={handleClose}
>
  <div class="city-picker">
    <label class="search-label" for="city-search-input">Search city or country</label>
    <input
      id="city-search-input"
      type="search"
      class="city-search-input"
      placeholder="e.g. Makkah, London, Jakarta, Toronto…"
      bind:value={query}
      autocomplete="off"
    />

    {#if totalMatches === 0}
      <p class="city-empty">No curated cities match "{query}".</p>
    {:else}
      <div class="region-list">
        {#each REGION_META as region (region.key)}
          {#if grouped[region.key].length > 0}
            <section class="region-group" aria-label={region.label}>
              <h3 class="region-heading">{region.label}</h3>
              <div class="city-grid">
                {#each grouped[region.key] as city (city.id)}
                  {@const isSelected = city.id === selectedCityId}
                  <button
                    type="button"
                    class="city-option {isSelected ? 'city-option--active' : ''}"
                    onclick={() => handlePick(city)}
                    aria-pressed={isSelected}
                  >
                    <span class="city-option__text">
                      <span class="city-option__name">{city.name}</span>
                      <span class="city-option__country">{city.country}</span>
                    </span>
                    {#if isSelected}
                      <Badge tone="accent" mono>CURRENT</Badge>
                    {/if}
                  </button>
                {/each}
              </div>
            </section>
          {/if}
        {/each}
      </div>
    {/if}
  </div>
</ModalDialog>

<style>
  .city-picker {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .search-label {
    font-family: var(--font-mono);
    font-size: 0.68rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--fg-muted);
  }

  .city-search-input {
    width: 100%;
    min-height: 44px;
    padding: 10px 12px;
    border-radius: var(--radius-input);
    border: 1px solid var(--border-interactive);
    background-color: var(--bg-elevated);
    color: var(--fg-primary);
    font-family: var(--font-sans);
    font-size: 0.9rem;
  }

  .city-search-input::placeholder {
    color: var(--fg-muted);
  }

  .city-search-input:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  .city-empty {
    margin: 0;
    padding: 16px 12px;
    border-radius: var(--radius-button);
    background-color: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    color: var(--fg-secondary);
    font-size: 0.875rem;
  }

  .region-list {
    display: flex;
    flex-direction: column;
    gap: 14px;
    max-height: 52dvh;
    overflow-y: auto;
    padding-right: 2px;
  }

  .region-group {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .region-heading {
    margin: 0;
    font-family: var(--font-mono);
    font-size: 0.68rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--fg-muted);
  }

  .city-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
  }

  @media (min-width: 440px) {
    .city-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  .city-option {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    min-height: 44px;
    min-width: 44px;
    padding: 8px 10px;
    border-radius: var(--radius-button);
    border: 1px solid var(--border-subtle);
    background-color: var(--bg-elevated);
    color: var(--fg-primary);
    text-align: left;
    cursor: pointer;
    transition:
      background-color var(--motion-duration-fast) var(--motion-ease),
      border-color var(--motion-duration-fast) var(--motion-ease);
  }

  .city-option:hover {
    background-color: var(--bg-subtle);
    border-color: var(--border-interactive);
  }

  .city-option--active {
    background-color: var(--bg-subtle);
    border-color: var(--accent);
  }

  .city-option:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  .city-option__text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .city-option__name {
    font-family: var(--font-sans);
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--fg-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .city-option__country {
    font-family: var(--font-sans);
    font-size: 0.72rem;
    color: var(--fg-muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
