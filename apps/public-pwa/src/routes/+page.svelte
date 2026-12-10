<script lang="ts">
import {
  type GlobePresenceSnapshot,
  type GlobeRecentArc,
  globePresenceSnapshotSchema,
} from "@final-third/rpc-types";
import {
  type CuratedCity,
  computeActiveFinalThirdBand,
  computeNightWindow,
} from "@final-third/solar-math";
import { Badge } from "@final-third/ui";
import { onMount, untrack } from "svelte";
import CityPickerModal from "$lib/components/CityPickerModal.svelte";
import HorizonSheet from "$lib/components/HorizonSheet.svelte";
import { CelestialGlobe, type GlobeBeacon } from "$lib/globe/index.js";
import {
  buildCityIcsPayload,
  deriveHorizonMode,
  detectInitialCity,
  formatActiveBandSummary,
  formatArcWhisper,
  formatCountdownMinutes,
  formatTimeInTimezone,
  getActiveCitiesInFinalThird,
  mapRecentArcToGlobeEvent,
  mergeBeaconsWithCities,
  mergeRecentArcs,
  mergeRegionalSnapshot,
} from "$lib/state/horizon.js";
import {
  buildPreviewGlobeSnapshot,
  buildSyntheticPreviewArc,
} from "$lib/state/preview-mode.js";
import { getShellStatusContext } from "$lib/state/shell-context.js";
import {
  createNightStreamClient,
  type NightStreamClient,
  type NightStreamConnectionState,
} from "$lib/ws/night-stream.js";

let now = $state(new Date());
let selectedCity = $state<CuratedCity>(
  detectInitialCity(
    typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC",
  ),
);
let activeStreamShard = $state<CuratedCity["region"]>(untrack(() => selectedCity.region));
let cityPickerOpen = $state(false);
let inspectedCityId = $state<string | null>(null);
let wasInsideFinalThird = $state(false);
let previewRecentArcs = $state<readonly GlobeRecentArc[]>([]);
let previewArcStep = 0;

let loadingSnapshot = $state(true);
let snapshotFailed = $state(false);
let offline = $state(false);
let wsState = $state<NightStreamConnectionState>("connecting");
let snapshot = $state<GlobePresenceSnapshot | null>(null);
let recentArcs = $state<readonly GlobeRecentArc[]>([]);
let whisperText = $state<string>(
  "Drag globe or use arrow keys to explore active cities in tonight's Final Third.",
);

let globe: ReturnType<typeof CelestialGlobe> | undefined = $state(undefined);
let nightStream: NightStreamClient | null = null;

const shellStatus = getShellStatusContext();
const preview3am = $derived(shellStatus?.previewMode ?? false);

const nightWindow = $derived(computeNightWindow(selectedCity.lat, selectedCity.lon, now));
const band = $derived(computeActiveFinalThirdBand(now));
const activeBandCities = $derived(getActiveCitiesInFinalThird(now));
const modeState = $derived(
  deriveHorizonMode({
    window: nightWindow,
    preview3am,
    wasInsideFinalThird,
  }),
);

const wsDegraded = $derived(
  !offline && (wsState === "degraded" || (snapshotFailed && wsState !== "connected")),
);

const previewSnapshot = $derived(
  preview3am ? buildPreviewGlobeSnapshot(selectedCity, now) : null,
);
const activeSnapshot = $derived(previewSnapshot ?? snapshot);
const activeRecentArcs = $derived(
  preview3am
    ? mergeRecentArcs(previewRecentArcs, previewSnapshot?.recentArcs ?? [])
    : recentArcs,
);

const beacons = $derived(mergeBeaconsWithCities(activeSnapshot, selectedCity));
const ambientArcs = $derived(
  activeRecentArcs.slice(0, 4).map((arc, index) => mapRecentArcToGlobeEvent(arc, index, true)),
);

const liveLightsAwake = $derived(activeSnapshot?.totalLightsAwake ?? 0);
const liveCitiesCount = $derived(activeSnapshot?.activeCitiesCount ?? 0);

const globeStageBadge = $derived.by(() => {
  if (modeState.isNightOrPreview) {
    return `FAJR IN ${formatCountdownMinutes(nightWindow.minutesUntilFajr)} · YOUR BAND IS LIVE`;
  }
  return formatActiveBandSummary(activeBandCities);
});

$effect(() => {
  if (nightWindow.isInsideFinalThird) {
    wasInsideFinalThird = true;
  }
});

$effect(() => {
  if (shellStatus === null) return;
  shellStatus.modeBadge =
    modeState.mode === "night"
      ? "LOCAL NIGHT"
      : modeState.mode === "preview"
        ? "PREVIEW 3 AM WATCH"
        : "DAYTIME WATCH";
  shellStatus.modeTone =
    modeState.mode === "night" ? "qiyam" : modeState.mode === "preview" ? "accent" : "neutral";
  shellStatus.localTimeLabel = formatTimeInTimezone(now, selectedCity.timezone);
  shellStatus.offline = offline;
  shellStatus.wsDegraded = wsDegraded;
});

function handleSelectBeacon(beacon: GlobeBeacon | null): void {
  inspectedCityId = beacon?.id ?? null;
  if (beacon !== null) {
    whisperText =
      beacon.activeCount > 0
        ? `${beacon.label} · ${beacon.activeCount} lights awake`
        : `${beacon.label} · Standby watch`;
  }
}

$effect(() => {
  if (!preview3am) {
    previewRecentArcs = [];
    previewArcStep = 0;
    return;
  }

  const city = selectedCity;
  const emitArc = () => {
    const arc = buildSyntheticPreviewArc(previewArcStep, city, new Date());
    previewArcStep += 1;
    const current = untrack(() => previewRecentArcs);
    previewRecentArcs = mergeRecentArcs(current, [arc]);
    untrack(() => globe)?.pushArc({
      kind: arc.type,
      from: { lat: arc.fromLat, lon: arc.fromLon, label: arc.fromCity },
      to: { lat: arc.toLat, lon: arc.toLon, label: arc.toCity },
    });
    whisperText = `Sample · ${formatArcWhisper(arc)}`;
  };

  untrack(emitArc);
  const timer = window.setInterval(emitArc, 3500);
  return () => {
    window.clearInterval(timer);
  };
});

function handleTogglePreview3am(): void {
  const next = !preview3am;
  if (shellStatus !== null) {
    shellStatus.previewMode = next;
  }
  if (next) {
    globe?.flyTo(selectedCity.lon, selectedCity.lat);
    whisperText = `Previewing 3 AM Night Watch centered on ${selectedCity.name} (simulated activity).`;
  } else {
    globe?.flyTo(band.centerLon, 18);
    whisperText = "Returned to Daytime Watch view.";
  }
}

function handleSelectCity(city: CuratedCity): void {
  selectedCity = city;
  activeStreamShard = city.region;
  inspectedCityId = city.id;
  wasInsideFinalThird = computeNightWindow(city.lat, city.lon, now).isInsideFinalThird;
  globe?.flyTo(city.lon, city.lat);
  nightStream?.switchCity({
    shard: city.region,
    cityLabel: city.name,
    lat: city.lat,
    lon: city.lon,
  });
  whisperText = `Horizon updated to ${city.name} (${city.region.toUpperCase()} band).`;
}

function handleDownloadIcs(): void {
  const payload = buildCityIcsPayload(selectedCity, nightWindow, now);
  const blob = new Blob([payload.content], { type: payload.mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = payload.filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
  whisperText = `Saved tonight's Final Third calendar reminder (${payload.filename}).`;
}

async function hydrateSnapshot(): Promise<void> {
  if (!navigator.onLine) {
    loadingSnapshot = false;
    return;
  }
  loadingSnapshot = true;
  snapshotFailed = false;
  try {
    const response = await fetch("/api/globe/snapshot", {
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      snapshotFailed = true;
      return;
    }
    const json: unknown = await response.json();
    const parsed = globePresenceSnapshotSchema.safeParse(json);
    if (!parsed.success) {
      snapshotFailed = true;
      return;
    }
    if (snapshot === null) {
      snapshot = parsed.data;
    } else {
      snapshot = mergeRegionalSnapshot(parsed.data, snapshot, activeStreamShard);
    }
    if (parsed.data.recentArcs !== undefined) {
      recentArcs = mergeRecentArcs(recentArcs, parsed.data.recentArcs);
    }
  } catch {
    snapshotFailed = true;
  } finally {
    loadingSnapshot = false;
  }
}

onMount(() => {
  offline = !navigator.onLine;
  void hydrateSnapshot();

  const client = createNightStreamClient({
    origin: window.location.origin,
    initialCity: {
      shard: selectedCity.region,
      cityLabel: selectedCity.name,
      lat: selectedCity.lat,
      lon: selectedCity.lon,
    },
    isOnline: () => navigator.onLine,
    onSnapshot: (nextSnapshot, arcs) => {
      const enrichedRegional: GlobePresenceSnapshot = {
        ...nextSnapshot,
        recentArcs: mergeRecentArcs(nextSnapshot.recentArcs ?? [], arcs),
      };
      snapshot = mergeRegionalSnapshot(snapshot, enrichedRegional, activeStreamShard);
      recentArcs = mergeRecentArcs(recentArcs, arcs);
      loadingSnapshot = false;
      snapshotFailed = false;
    },
    onPresence: (nextSnapshot) => {
      snapshot = mergeRegionalSnapshot(snapshot, nextSnapshot, activeStreamShard);
      loadingSnapshot = false;
    },
    onArc: (arc) => {
      recentArcs = mergeRecentArcs(recentArcs, [arc]);
      globe?.pushArc({
        kind: arc.type,
        from: { lat: arc.fromLat, lon: arc.fromLon, label: arc.fromCity },
        to: { lat: arc.toLat, lon: arc.toLon, label: arc.toCity },
      });
      whisperText = formatArcWhisper(arc);
    },
    onConnectionState: (state) => {
      wsState = state;
    },
  });
  nightStream = client;
  client.connect();

  const onOnline = () => {
    offline = false;
    client.setOnline(true);
    void hydrateSnapshot();
  };
  const onOffline = () => {
    offline = true;
    loadingSnapshot = false;
    client.setOnline(false);
  };

  window.addEventListener("online", onOnline);
  window.addEventListener("offline", onOffline);

  const clockTimer = window.setInterval(() => {
    now = new Date();
  }, 60_000);

  return () => {
    window.removeEventListener("online", onOnline);
    window.removeEventListener("offline", onOffline);
    window.clearInterval(clockTimer);
    client.dispose();
    nightStream = null;
  };
});
</script>

<svelte:head>
  <title>The Final Third — Global Night Watch</title>
</svelte:head>

<section class="home-grid" aria-label="Celestial Globe and Local Horizon">
  <div class="globe-stage-col">
    <div class="stage-status-row">
      <Badge tone={modeState.isNightOrPreview ? "qiyam" : "accent"} mono>
        {globeStageBadge}
      </Badge>
    </div>

    <CelestialGlobe
      bind:this={globe}
      {beacons}
      selectedCityId={inspectedCityId}
      userCity={selectedCity}
      {now}
      nightMode={modeState.isNightOrPreview}
      autoSpin={!modeState.isNightOrPreview}
      arcs={ambientArcs}
      onSelectBeacon={handleSelectBeacon}
    />

    <p class="whisper-ticker" aria-live="polite">
      {whisperText}
    </p>
  </div>

  <div class="horizon-col">
    <HorizonSheet
      city={selectedCity}
      {nightWindow}
      mode={modeState.mode}
      hasDawnArrived={modeState.hasDawnArrived}
      loading={preview3am ? false : loadingSnapshot}
      {offline}
      {wsDegraded}
      {liveLightsAwake}
      {liveCitiesCount}
      onOpenCityPicker={() => {
        cityPickerOpen = true;
      }}
      onTogglePreview3am={handleTogglePreview3am}
      onDownloadIcs={handleDownloadIcs}
    />
  </div>
</section>

<CityPickerModal
  open={cityPickerOpen}
  selectedCityId={selectedCity.id}
  onSelectCity={handleSelectCity}
  onClose={() => {
    cityPickerOpen = false;
  }}
/>

<style>
  .home-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
    align-items: start;
  }

  @media (min-width: 960px) {
    .home-grid {
      grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
      gap: 24px;
    }
  }

  .globe-stage-col,
  .horizon-col {
    min-width: 0;
  }

  .globe-stage-col {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .stage-status-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .whisper-ticker {
    margin: 0;
    min-height: 20px;
    padding: 8px 10px;
    border-radius: var(--radius-button);
    background-color: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    font-family: var(--font-mono);
    font-size: 0.72rem;
    line-height: 1.4;
    color: var(--fg-secondary);
  }
</style>
