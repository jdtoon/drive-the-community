<script lang="ts">
import {
  CURATED_WORLD_CITIES,
  type CuratedCity,
  computeActiveFinalThirdBand,
  guessCityFromTimezone,
} from "@final-third/solar-math";
import { Badge, Button, SurfaceCard } from "@final-third/ui";
import { onMount } from "svelte";
import {
  CelestialGlobe,
  type GlobeArcEvent,
  type GlobeBeacon,
  greatCircleDistanceRad,
  isPointInBand,
} from "$lib/globe/index.js";

const PEER_WATCH_CITY_IDS = new Set([
  "makkah",
  "cairo",
  "london",
  "istanbul",
  "jakarta",
  "kuala-lumpur",
  "new-york",
]);

let now = $state(new Date());
let nightMode = $state(false);
let autoSpin = $state(true);
let selectedCityId = $state<string | null>(null);
let globe: ReturnType<typeof CelestialGlobe> | undefined = $state(undefined);

const detectedTimezone = $derived(
  typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC",
);
const userCity = $derived(guessCityFromTimezone(detectedTimezone));
const band = $derived(computeActiveFinalThirdBand(now));

const makkahCity = CURATED_WORLD_CITIES.find((c) => c.id === "makkah") ?? CURATED_WORLD_CITIES[0];
const cairoCity = CURATED_WORLD_CITIES.find((c) => c.id === "cairo") ?? CURATED_WORLD_CITIES[1];
const londonCity = CURATED_WORLD_CITIES.find((c) => c.id === "london") ?? CURATED_WORLD_CITIES[2];

const originCity = $derived(userCity);
const peerCity = $derived.by((): CuratedCity => {
  const candidate = originCity.id === "makkah" ? cairoCity : makkahCity;
  if (
    candidate !== undefined &&
    candidate.id !== originCity.id &&
    greatCircleDistanceRad(originCity, candidate) >= 0.05
  ) {
    return candidate;
  }
  if (
    londonCity !== undefined &&
    londonCity.id !== originCity.id &&
    greatCircleDistanceRad(originCity, londonCity) >= 0.05
  ) {
    return londonCity;
  }
  return cairoCity ?? originCity;
});

const beacons = $derived.by((): readonly GlobeBeacon[] => {
  return CURATED_WORLD_CITIES.map((city, index) => {
    const inBand = isPointInBand(city.lat, city.lon, band);
    const isUser = city.id === userCity.id;
    const isPeer = PEER_WATCH_CITY_IDS.has(city.id);

    let activeCount = 0;
    if (inBand) {
      activeCount = ((index * 17 + 19) % 48) + 12;
    } else if (isPeer) {
      activeCount = ((index * 11 + 7) % 19) + 5;
    }
    if (isUser && activeCount === 0) {
      activeCount = 6;
    }

    return {
      id: city.id,
      label: city.name,
      lat: city.lat,
      lon: city.lon,
      activeCount,
      isUserCity: isUser,
    };
  });
});

const ambientArcs = $derived<readonly GlobeArcEvent[]>([
  {
    id: "ambient-night-watch",
    kind: "dua",
    from: { lat: originCity.lat, lon: originCity.lon, label: originCity.name },
    to: { lat: peerCity.lat, lon: peerCity.lon, label: peerCity.name },
    persistent: true,
  },
]);

const activeBeaconCount = $derived(
  beacons.filter((b) => b.activeCount > 0 || Boolean(b.isUserCity)).length,
);

const inspectedCity = $derived.by(() => {
  if (selectedCityId === null) return null;
  const city = CURATED_WORLD_CITIES.find((c) => c.id === selectedCityId);
  const beacon = beacons.find((b) => b.id === selectedCityId);
  if (city === undefined || beacon === undefined) return null;
  return {
    city,
    beacon,
    inBand: isPointInBand(city.lat, city.lon, band),
  };
});

function handleSelectBeacon(beacon: GlobeBeacon | null): void {
  selectedCityId = beacon?.id ?? null;
}

function sendDemoDuaArc(): void {
  globe?.pushArc({
    kind: "dua",
    from: { lat: originCity.lat, lon: originCity.lon, label: originCity.name },
    to: { lat: peerCity.lat, lon: peerCity.lon, label: peerCity.name },
  });
}

function sendDemoAmeenArc(): void {
  globe?.pushArc({
    kind: "ameen",
    from: { lat: peerCity.lat, lon: peerCity.lon, label: peerCity.name },
    to: { lat: originCity.lat, lon: originCity.lon, label: originCity.name },
  });
}

onMount(() => {
  const timer = window.setInterval(() => {
    now = new Date();
  }, 60_000);
  return () => window.clearInterval(timer);
});
</script>

<svelte:head>
  <title>The Final Third — Celestial Night Watch</title>
</svelte:head>

<main class="page-shell">
  <header class="page-header">
    <div class="brand-lockup">
      <span class="brand-arabic" lang="ar" dir="rtl">ثلث</span>
      <div class="brand-titles">
        <span class="eyebrow">OBSERVATORY NIGHT WATCH</span>
        <h1>The Final Third</h1>
      </div>
    </div>
    <div class="header-badges">
      <Badge tone="accent" mono>BAND {Math.round(band.centerLon)}°</Badge>
      <Badge tone="qiyam" mono>{activeBeaconCount} CITIES AWAKE</Badge>
    </div>
  </header>

  <section class="watch-grid" aria-label="Interactive Celestial World Globe">
    <div class="globe-column">
      <CelestialGlobe
        bind:this={globe}
        {beacons}
        {selectedCityId}
        {userCity}
        {now}
        {nightMode}
        {autoSpin}
        arcs={ambientArcs}
        onSelectBeacon={handleSelectBeacon}
      />
    </div>

    <div class="telemetry-column">
      <SurfaceCard tone="card" reticle padding="md" as="section">
        <div class="telemetry-stack">
          <div class="telemetry-header">
            <span class="eyebrow">ACTIVE TWILIGHT MERIDIAN</span>
            <p class="telemetry-copy">
              Quietly tracking the curved Last-Third band across {activeBeaconCount} active night
              watch cities. Drag to rotate or tap any beacon to inspect.
            </p>
          </div>

          <div class="readout-card" aria-live="polite">
            {#if inspectedCity !== null}
              <div class="readout-top">
                <div>
                  <h2 class="readout-city">{inspectedCity.city.name}</h2>
                  <p class="readout-meta">
                    {inspectedCity.city.country} · {inspectedCity.city.region.toUpperCase()}
                  </p>
                </div>
                <Badge tone={inspectedCity.inBand ? "accent" : "neutral"} mono>
                  {inspectedCity.inBand ? "IN FINAL THIRD" : "STANDBY WATCH"}
                </Badge>
              </div>
              <p class="readout-count">
                {inspectedCity.beacon.activeCount} awake
                {#if inspectedCity.beacon.isUserCity} · Your local horizon{/if}
              </p>
            {:else}
              <div class="readout-top">
                <div>
                  <h2 class="readout-city">{userCity.name}</h2>
                  <p class="readout-meta">
                    {userCity.country} · LOCAL HORIZON
                  </p>
                </div>
                <Badge
                  tone={isPointInBand(userCity.lat, userCity.lon, band) ? "accent" : "neutral"}
                  mono
                >
                  {isPointInBand(userCity.lat, userCity.lon, band)
                    ? "IN FINAL THIRD"
                    : "OUTSIDE BAND"}
                </Badge>
              </div>
              <p class="readout-count">
                Tap any pulsing city beacon on the globe to inspect its night watch tally.
              </p>
            {/if}
          </div>

          <div class="controls-block">
            <span class="eyebrow">GLOBE SHOWCASE CONTROLS</span>
            <div class="controls-grid">
              <Button
                variant={nightMode ? "primary" : "secondary"}
                aria-pressed={nightMode}
                onclick={() => {
                  nightMode = !nightMode;
                }}
              >
                Toggle 3 AM Tint
              </Button>
              <Button
                variant="secondary"
                aria-pressed={!autoSpin}
                onclick={() => {
                  autoSpin = !autoSpin;
                }}
              >
                {autoSpin ? "Pause Spin" : "Resume Spin"}
              </Button>
              <Button variant="secondary" onclick={sendDemoDuaArc}>
                Send Demo Dua Arc
              </Button>
              <Button variant="secondary" onclick={sendDemoAmeenArc}>
                Send Demo Ameen Arc
              </Button>
            </div>
          </div>
        </div>
      </SurfaceCard>
    </div>
  </section>
</main>

<style>
  .page-shell {
    width: 100%;
    max-width: 1180px;
    margin: 0 auto;
    min-height: 100dvh;
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  @media (min-width: 361px) {
    .page-shell {
      padding: 16px;
      gap: 20px;
    }
  }

  .page-header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding-bottom: 12px;
    border-bottom: 1px solid var(--border-subtle);
  }

  .brand-lockup {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  .brand-arabic {
    font-family: var(--font-arabic);
    font-size: 1.75rem;
    font-weight: 600;
    line-height: 1.2;
    color: var(--accent);
  }

  .brand-titles {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .brand-titles h1 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.62rem;
    font-weight: 400;
    line-height: 1.18;
    color: var(--fg-primary);
  }

  .eyebrow {
    font-family: var(--font-mono);
    font-size: 0.66rem;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--fg-muted);
  }

  .header-badges {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .watch-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
    align-items: start;
  }

  @media (min-width: 960px) {
    .watch-grid {
      grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
      gap: 24px;
    }
  }

  .globe-column,
  .telemetry-column {
    min-width: 0;
  }

  .telemetry-stack {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .telemetry-header {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .telemetry-copy {
    margin: 0;
    font-size: 0.88rem;
    line-height: 1.5;
    color: var(--fg-secondary);
  }

  .readout-card {
    padding: 12px;
    border-radius: var(--radius-button);
    background-color: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .readout-top {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
  }

  .readout-city {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.32rem;
    font-weight: 400;
    line-height: 1.25;
    color: var(--fg-primary);
  }

  .readout-meta {
    margin: 2px 0 0;
    font-family: var(--font-mono);
    font-size: 0.68rem;
    letter-spacing: 0.08em;
    color: var(--fg-muted);
  }

  .readout-count {
    margin: 0;
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 0.8rem;
    color: var(--qiyam);
  }

  .controls-block {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .controls-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
  }

  @media (min-width: 480px) {
    .controls-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
