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
import { onMount, untrack } from "svelte";
import CityPickerModal from "$lib/components/CityPickerModal.svelte";
import HorizonSheet from "$lib/components/HorizonSheet.svelte";
import { CelestialGlobe, type GlobeBeacon } from "$lib/globe/index.js";
import {
  buildCityIcsPayload,
  deriveHorizonMode,
  detectInitialCity,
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

let offline = $state(false);
let snapshot = $state<GlobePresenceSnapshot | null>(null);
let recentArcs = $state<readonly GlobeRecentArc[]>([]);
let announcement = $state("");

let globe: ReturnType<typeof CelestialGlobe> | undefined = $state(undefined);
let nightStream: NightStreamClient | null = null;

const shellStatus = getShellStatusContext();
const preview3am = $derived(shellStatus?.previewMode ?? false);

const nightWindow = $derived(computeNightWindow(selectedCity.lat, selectedCity.lon, now));
const band = $derived(computeActiveFinalThirdBand(now));
const modeState = $derived(
  deriveHorizonMode({
    window: nightWindow,
    preview3am,
    wasInsideFinalThird,
  }),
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

$effect(() => {
  if (nightWindow.isInsideFinalThird) {
    wasInsideFinalThird = true;
  }
});

$effect(() => {
  if (shellStatus === null) return;
  shellStatus.offline = offline;
});

function handleSelectBeacon(beacon: GlobeBeacon | null): void {
  inspectedCityId = beacon?.id ?? null;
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
  } else {
    globe?.flyTo(band.centerLon, 18);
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
  announcement = `City changed to ${city.name}.`;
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
  announcement = "Calendar reminder saved.";
}

async function hydrateSnapshot(): Promise<void> {
  if (!navigator.onLine) return;
  try {
    const response = await fetch("/api/globe/snapshot", {
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return;
    const json: unknown = await response.json();
    const parsed = globePresenceSnapshotSchema.safeParse(json);
    if (!parsed.success) return;
    if (snapshot === null) {
      snapshot = parsed.data;
    } else {
      snapshot = mergeRegionalSnapshot(parsed.data, snapshot, activeStreamShard);
    }
    if (parsed.data.recentArcs !== undefined) {
      recentArcs = mergeRecentArcs(recentArcs, parsed.data.recentArcs);
    }
  } catch {
    // The globe still works without live presence; the stream retries on its own.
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
    },
    onPresence: (nextSnapshot) => {
      snapshot = mergeRegionalSnapshot(snapshot, nextSnapshot, activeStreamShard);
    },
    onArc: (arc) => {
      recentArcs = mergeRecentArcs(recentArcs, [arc]);
      globe?.pushArc({
        kind: arc.type,
        from: { lat: arc.fromLat, lon: arc.fromLon, label: arc.fromCity },
        to: { lat: arc.toLat, lon: arc.toLon, label: arc.toCity },
      });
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
  <title>Thuluth</title>
</svelte:head>

<section class="home-grid" aria-label="Globe and prayer times">
  <div class="globe-stage-col">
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

  </div>

  <div class="horizon-col">
    <HorizonSheet
      city={selectedCity}
      {nightWindow}
      mode={modeState.mode}
      hasDawnArrived={modeState.hasDawnArrived}
      onOpenCityPicker={() => {
        cityPickerOpen = true;
      }}
      onTogglePreview3am={handleTogglePreview3am}
      onDownloadIcs={handleDownloadIcs}
    />
  </div>
  <p class="sr-only" aria-live="polite">{announcement}</p>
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
    gap: 4px;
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

  @media (min-width: 960px) {
    .horizon-col {
      align-self: center;
    }
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
  }
</style>
