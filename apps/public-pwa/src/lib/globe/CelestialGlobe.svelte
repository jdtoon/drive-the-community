<script module lang="ts">
import type { CenterPoint, GlobeArcEvent, GlobeBeacon } from "@final-third/globe";
import type { CuratedCity } from "@final-third/solar-math";

export interface CelestialGlobeProps {
  beacons?: readonly GlobeBeacon[];
  selectedCityId?: string | null;
  userCity?: CuratedCity | null;
  now?: Date;
  nightMode?: boolean;
  autoSpin?: boolean;
  reducedMotion?: boolean;
  initialCenter?: CenterPoint;
  arcs?: readonly GlobeArcEvent[];
  onSelectBeacon?: (beacon: GlobeBeacon | null) => void;
  onViewChange?: (center: CenterPoint) => void;
  class?: string;
}
</script>

<script lang="ts">
import {
  BEACON_MIN_Z,
  clampLat,
  createNightShadeLayer,
  dragCenter,
  type GlobePalette,
  type GlobeView,
  hitTest,
  interpolateCenter,
  type NightShadeLayer,
  normalizeLon,
  projectPoint,
  renderGlobeFrame,
  resolveGlobePalette,
  shortestLonDelta,
} from "@final-third/globe";
import { computeActiveFinalThirdBand, guessCityFromTimezone } from "@final-third/solar-math";
import { onMount, untrack } from "svelte";

const MAKKAH_COORDS: CenterPoint = { lon: 39.8262, lat: 21.4225 };
const MAX_TRANSIENT_ARCS = 24;
const SPIN_DEG_PER_SEC = 4.8;

let {
  beacons = [],
  selectedCityId = null,
  userCity = null,
  now = new Date(),
  nightMode = false,
  autoSpin = true,
  reducedMotion = false,
  initialCenter,
  arcs = [],
  onSelectBeacon,
  onViewChange,
  class: className = "",
}: CelestialGlobeProps = $props();

const band = $derived(computeActiveFinalThirdBand(now));

function computeDefaultCenter(): CenterPoint {
  if (initialCenter !== undefined) {
    return { lon: normalizeLon(initialCenter.lon), lat: clampLat(initialCenter.lat) };
  }
  if (nightMode && userCity !== null) {
    return { lon: normalizeLon(userCity.lon), lat: clampLat(userCity.lat) };
  }
  return { lon: normalizeLon(computeActiveFinalThirdBand(now).centerLon), lat: 18 };
}

let center = $state<CenterPoint>(untrack(computeDefaultCenter));
let selectedBeaconId = $state<string | null>(untrack(() => selectedCityId ?? null));
let hoveredBeaconId = $state<string | null>(null);
let transientArcs = $state<GlobeArcEvent[]>([]);
let liveAnnouncement = $state<string>("");

let cssWidth = $state(320);
let cssHeight = $state(260);
let systemReducedMotion = $state(false);
let docReducedMotion = $state(false);
let pageHidden = $state(false);

const effectiveReducedMotion = $derived(reducedMotion || systemReducedMotion || docReducedMotion);

const view = $derived.by((): GlobeView => {
  const radius = Math.max(0, Math.min(cssWidth, cssHeight) * 0.41);
  return { centerLon: center.lon, centerLat: center.lat, radius, cx: cssWidth / 2, cy: cssHeight / 2 };
});

const allArcs = $derived<readonly GlobeArcEvent[]>([...arcs, ...transientArcs]);
const activeCitiesCount = $derived(
  beacons.filter((b) => b.activeCount > 0 || Boolean(b.isUserCity)).length,
);
const inspectedBeacon = $derived.by(() => {
  const id = selectedBeaconId ?? hoveredBeaconId;
  return id === null ? null : (beacons.find((b) => b.id === id) ?? null);
});

const tooltipPosition = $derived.by(() => {
  if (inspectedBeacon === null || view.radius <= 0) return null;
  const p = projectPoint(inspectedBeacon.lat, inspectedBeacon.lon, view);
  if (p.z <= BEACON_MIN_Z) return null;
  return {
    left: Math.max(8, Math.min(Math.max(8, cssWidth - 176), p.x - 72)),
    top: Math.max(8, Math.min(Math.max(8, cssHeight - 54), p.y - 48)),
  };
});

const canvasAriaLabel = $derived(
  `3D Celestial Globe centered at ${Math.round(center.lat)} degrees latitude, ${Math.round(center.lon)} degrees longitude. ${activeCitiesCount} active cities in night watch. Use arrow keys to rotate, Home to jump to the last third of the night, Escape to clear selection.`,
);

let canvasEl: HTMLCanvasElement | null = $state(null);
let stageEl: HTMLDivElement | null = $state(null);
let palette: GlobePalette = resolveGlobePalette(null);
let shadeLayer: NightShadeLayer | null = null;

let dragging = false;
let activePointerId: number | null = null;
let lastPointerX = 0;
let lastPointerY = 0;
let dragMovedPx = 0;
let velLon = 0;
let velLat = 0;
let flyAnim: { from: CenterPoint; to: CenterPoint; startMs: number; durationMs: number } | null =
  null;
let rafId: number | null = null;
let startTimestampMs = 0;
let lastFrameTimestampMs = 0;

function pruneExpiredArcs(list: readonly GlobeArcEvent[], nowMs: number): GlobeArcEvent[] {
  return list.filter((a) => {
    if (a.persistent) return true;
    const created = a.createdAtMs ?? nowMs;
    const dur = a.durationMs ?? 2400;
    return nowMs - created <= dur * 1.3;
  });
}

function drawFrame(elapsedMs: number): void {
  const ctx = canvasEl?.getContext("2d") ?? null;
  if (ctx === null) return;
  const dpr = Math.min(typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1, 2);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  renderGlobeFrame(
    ctx,
    cssWidth,
    cssHeight,
    {
      view,
      band,
      beacons,
      arcs: allArcs,
      nightMode,
      reducedMotion: effectiveReducedMotion,
      elapsedMs,
      nowMs: Date.now(),
      selectedBeaconId,
      hoveredBeaconId,
    },
    palette,
    shadeLayer,
  );
}

function stopLoop(): void {
  if (rafId !== null && typeof cancelAnimationFrame === "function") {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function stepLoop(timestampMs: number): void {
  rafId = null;
  if (pageHidden || effectiveReducedMotion) {
    drawFrame(0);
    return;
  }

  if (startTimestampMs === 0) startTimestampMs = timestampMs;
  if (lastFrameTimestampMs === 0) lastFrameTimestampMs = timestampMs;
  const dtMs = Math.min(64, Math.max(0, timestampMs - lastFrameTimestampMs));
  lastFrameTimestampMs = timestampMs;

  let viewChanged = false;
  if (flyAnim !== null) {
    const progress = (timestampMs - flyAnim.startMs) / Math.max(1, flyAnim.durationMs);
    center = interpolateCenter(flyAnim.from, flyAnim.to, progress);
    viewChanged = true;
    if (progress >= 1) {
      center = flyAnim.to;
      flyAnim = null;
    }
  } else if (!dragging) {
    if (Math.abs(velLon) > 0.005 || Math.abs(velLat) > 0.005) {
      center = { lon: normalizeLon(center.lon + velLon), lat: clampLat(center.lat + velLat) };
      const decay = 0.93 ** (dtMs / 16.667);
      velLon = Math.abs(velLon * decay) <= 0.005 ? 0 : velLon * decay;
      velLat = Math.abs(velLat * decay) <= 0.005 ? 0 : velLat * decay;
      viewChanged = true;
    } else if (autoSpin) {
      center = { lon: normalizeLon(center.lon + (SPIN_DEG_PER_SEC * dtMs) / 1000), lat: center.lat };
      viewChanged = true;
    }
  }
  if (viewChanged) onViewChange?.(center);

  if (transientArcs.length > 0) {
    const pruned = pruneExpiredArcs(transientArcs, Date.now());
    if (pruned.length !== transientArcs.length) transientArcs = pruned;
  }

  drawFrame(timestampMs - startTimestampMs);
  rafId = requestAnimationFrame(stepLoop);
}

function ensureLoop(): void {
  if (pageHidden || effectiveReducedMotion) {
    stopLoop();
    drawFrame(0);
    return;
  }
  if (rafId === null && typeof requestAnimationFrame === "function") {
    lastFrameTimestampMs = 0;
    rafId = requestAnimationFrame(stepLoop);
  }
}

export function flyTo(lon: number, lat: number, durationMs = 650): void {
  const target: CenterPoint = { lon: normalizeLon(lon), lat: clampLat(lat) };
  velLon = 0;
  velLat = 0;
  if (effectiveReducedMotion || durationMs <= 0) {
    flyAnim = null;
    center = target;
    onViewChange?.(center);
    drawFrame(0);
    return;
  }
  flyAnim = {
    from: { ...center },
    to: target,
    startMs: typeof performance !== "undefined" ? performance.now() : Date.now(),
    durationMs,
  };
  ensureLoop();
}

export function pushArc(arcEvent: GlobeArcEvent): void {
  const nowMs = Date.now();
  const stamped: GlobeArcEvent = { ...arcEvent, createdAtMs: arcEvent.createdAtMs ?? nowMs };
  const base = effectiveReducedMotion ? transientArcs : pruneExpiredArcs(transientArcs, nowMs);
  transientArcs = [...base, stamped].slice(-MAX_TRANSIENT_ARCS);

  liveAnnouncement =
    arcEvent.kind === "ameen"
      ? `Ameen ripple arc returning${arcEvent.to.label ? ` to ${arcEvent.to.label}` : " across the night watch"}`
      : `Dua comet arc rising${arcEvent.to.label ? ` toward ${arcEvent.to.label}` : " across the globe"}`;

  if (effectiveReducedMotion) drawFrame(0);
  else ensureLoop();
}

function jumpToBand(): void {
  flyTo(band.centerLon, 18);
  liveAnnouncement = `Centered on the last third of the night at ${Math.round(band.centerLon)} degrees longitude`;
}

function centerOnUserCity(): void {
  const tz = typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC";
  const target = userCity ?? guessCityFromTimezone(tz);
  flyTo(target.lon, target.lat);
  liveAnnouncement = `Centered on ${target.name}`;
}

function centerOnMakkah(): void {
  flyTo(MAKKAH_COORDS.lon, MAKKAH_COORDS.lat);
  liveAnnouncement = "Centered on Makkah";
}

function selectBeaconById(id: string | null): void {
  selectedBeaconId = id;
  const match = id === null ? null : (beacons.find((b) => b.id === id) ?? null);
  onSelectBeacon?.(match);
  liveAnnouncement =
    match !== null
      ? match.isUserCity
        ? `${match.label}, your city, ${match.activeCount} awake`
        : `${match.label}, ${match.activeCount} awake`
      : "Cleared city selection";
  if (effectiveReducedMotion) drawFrame(0);
}

function localCanvasCoords(e: PointerEvent): { x: number; y: number } {
  if (canvasEl === null) return { x: 0, y: 0 };
  const rect = canvasEl.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

function handlePointerDown(e: PointerEvent): void {
  if (canvasEl === null) return;
  dragging = true;
  activePointerId = e.pointerId;
  flyAnim = null;
  velLon = 0;
  velLat = 0;
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
  dragMovedPx = 0;
  try {
    canvasEl.setPointerCapture?.(e.pointerId);
  } catch {
    // Ignore synthetic pointer events without active pointerId
  }
}

function handlePointerMove(e: PointerEvent): void {
  if (dragging && (activePointerId === null || e.pointerId === activePointerId)) {
    const dx = e.clientX - lastPointerX;
    const dy = e.clientY - lastPointerY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    dragMovedPx += Math.hypot(dx, dy);

    const next = dragCenter(center, dx, dy, Math.max(40, view.radius));
    velLon = shortestLonDelta(center.lon, next.lon);
    velLat = next.lat - center.lat;
    center = next;
    onViewChange?.(center);
    if (effectiveReducedMotion) drawFrame(0);
    return;
  }
  if (e.pointerType !== "touch") {
    const { x, y } = localCanvasCoords(e);
    const nextHover = hitTest(beacons, x, y, view, 16, BEACON_MIN_Z);
    if (nextHover !== hoveredBeaconId) {
      hoveredBeaconId = nextHover;
      if (effectiveReducedMotion) drawFrame(0);
    }
  }
}

function handlePointerUp(e: PointerEvent): void {
  if (canvasEl !== null && activePointerId !== null) {
    try {
      canvasEl.releasePointerCapture?.(activePointerId);
    } catch {
      // Ignore if capture already released
    }
  }
  const wasTap = dragging && e.type === "pointerup" && dragMovedPx <= 6;
  dragging = false;
  activePointerId = null;
  if (!wasTap) return;

  velLon = 0;
  velLat = 0;
  const { x, y } = localCanvasCoords(e);
  const hitId = hitTest(beacons, x, y, view, 24, BEACON_MIN_Z);
  if (hitId !== null) selectBeaconById(selectedBeaconId === hitId ? null : hitId);
  else if (selectedBeaconId !== null) selectBeaconById(null);
}

function handlePointerLeave(): void {
  if (!dragging && hoveredBeaconId !== null) {
    hoveredBeaconId = null;
    if (effectiveReducedMotion) drawFrame(0);
  }
}

function rotateStep(dLon: number, dLat: number): void {
  flyAnim = null;
  center = { lon: normalizeLon(center.lon + dLon), lat: clampLat(center.lat + dLat) };
  onViewChange?.(center);
}

function handleKeyDown(e: KeyboardEvent): void {
  let handled = true;
  if (e.key === "ArrowLeft") rotateStep(-10, 0);
  else if (e.key === "ArrowRight") rotateStep(10, 0);
  else if (e.key === "ArrowUp") rotateStep(0, 8);
  else if (e.key === "ArrowDown") rotateStep(0, -8);
  else if (e.key === "Home") jumpToBand();
  else if (e.key === "Escape") {
    hoveredBeaconId = null;
    selectBeaconById(null);
  } else {
    handled = false;
  }

  if (handled) {
    e.preventDefault();
    if (effectiveReducedMotion) drawFrame(0);
  }
}

let lastSyncedCityId: string | null | undefined = untrack(() => selectedCityId);
$effect(() => {
  if (selectedCityId !== lastSyncedCityId) {
    lastSyncedCityId = selectedCityId;
    selectedBeaconId = selectedCityId ?? null;
  }
});

$effect(() => {
  void [now, beacons, allArcs, nightMode, selectedBeaconId, hoveredBeaconId, band, cssWidth, cssHeight, center, effectiveReducedMotion];
  if (canvasEl === null) return;
  if (effectiveReducedMotion) {
    stopLoop();
    drawFrame(0);
  } else if (!pageHidden && rafId === null) {
    ensureLoop();
  }
});

onMount(() => {
  if (canvasEl !== null) palette = resolveGlobePalette(canvasEl);
  shadeLayer = createNightShadeLayer();

  const updateDocReducedMotion = () => {
    docReducedMotion = Boolean(
      document.documentElement.getAttribute("data-reduced-motion") === "true" ||
        canvasEl?.closest('[data-reduced-motion="true"]'),
    );
  };
  updateDocReducedMotion();

  const mediaQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)") ?? null;
  if (mediaQuery !== null) systemReducedMotion = mediaQuery.matches;
  const onMediaChange = (ev: MediaQueryListEvent) => {
    systemReducedMotion = ev.matches;
    ensureLoop();
  };
  mediaQuery?.addEventListener("change", onMediaChange);

  const mutationObserver =
    typeof MutationObserver !== "undefined"
      ? new MutationObserver(() => {
          updateDocReducedMotion();
          ensureLoop();
        })
      : null;
  mutationObserver?.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-reduced-motion"],
  });

  const syncCanvasSize = (width: number, height: number) => {
    if (canvasEl === null || width <= 0 || height <= 0) return;
    cssWidth = width;
    cssHeight = height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvasEl.width = Math.round(width * dpr);
    canvasEl.height = Math.round(height * dpr);
    drawFrame(effectiveReducedMotion ? 0 : Math.max(0, performance.now() - startTimestampMs));
  };

  if (stageEl !== null) {
    const rect = stageEl.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) syncCanvasSize(rect.width, rect.height);
  }

  const resizeObserver =
    typeof ResizeObserver !== "undefined" && stageEl !== null
      ? new ResizeObserver((entries) => {
          const entry = entries[0];
          if (entry !== undefined) syncCanvasSize(entry.contentRect.width, entry.contentRect.height);
        })
      : null;
  if (stageEl !== null) resizeObserver?.observe(stageEl);

  const onVisibilityChange = () => {
    pageHidden = document.visibilityState === "hidden";
    if (pageHidden) stopLoop();
    else ensureLoop();
  };
  pageHidden = document.visibilityState === "hidden";
  document.addEventListener("visibilitychange", onVisibilityChange);
  ensureLoop();

  return () => {
    stopLoop();
    mediaQuery?.removeEventListener("change", onMediaChange);
    mutationObserver?.disconnect();
    resizeObserver?.disconnect();
    document.removeEventListener("visibilitychange", onVisibilityChange);
  };
});
</script>

<div class="globe-shell {className}">
  <div class="globe-stage" bind:this={stageEl}>
    <!-- svelte-ignore a11y_no_interactive_element_to_noninteractive_role -->
    <canvas
      bind:this={canvasEl}
      class="globe-canvas"
      tabindex="0"
      role="application"
      aria-roledescription="interactive 3D celestial globe"
      aria-label={canvasAriaLabel}
      onpointerdown={handlePointerDown}
      onpointermove={handlePointerMove}
      onpointerup={handlePointerUp}
      onpointercancel={handlePointerUp}
      onpointerleave={handlePointerLeave}
      onkeydown={handleKeyDown}
    ></canvas>

    {#if inspectedBeacon !== null && tooltipPosition !== null}
      <div
        class="globe-tooltip"
        role="status"
        style="left: {tooltipPosition.left}px; top: {tooltipPosition.top}px;"
      >
        <span class="globe-tooltip__city">{inspectedBeacon.label}</span>
        <span class="globe-tooltip__count">
          {#if inspectedBeacon.isUserCity}Your city · {/if}{inspectedBeacon.activeCount} awake
        </span>
      </div>
    {/if}
  </div>

  <div class="globe-presets" role="group" aria-label="Globe camera presets">
    <button type="button" class="globe-preset-btn" onclick={jumpToBand}>
      Last third of the night
    </button>
    <button type="button" class="globe-preset-btn" onclick={centerOnUserCity}>
      Center My City
    </button>
    <button type="button" class="globe-preset-btn" onclick={centerOnMakkah}>Center Makkah</button>
  </div>

  <p class="globe-sr-summary" aria-live="polite">
    Last third of the night centered near {Math.round(band.centerLon)}° longitude · {activeCitiesCount}
    active cities {#if liveAnnouncement}· {liveAnnouncement}{/if}
  </p>
</div>

<style>
  .globe-shell { display: flex; flex-direction: column; gap: 12px; width: 100%; min-width: 0; }
  .globe-stage { position: relative; width: 100%; height: 220px; border-radius: var(--radius-card); background-color: var(--bg-canvas); border: 1px solid var(--border-subtle); overflow: hidden; }
  @media (min-width: 361px) { .globe-stage { height: 260px; } }
  @media (min-width: 960px) { .globe-stage { height: auto; min-height: 360px; max-height: 520px; aspect-ratio: 1 / 1; } }
  .globe-canvas { display: block; width: 100%; height: 100%; touch-action: none; cursor: grab; }
  .globe-canvas:active { cursor: grabbing; }
  .globe-canvas:focus-visible { outline: 2px solid var(--border-interactive); outline-offset: -2px; }
  .globe-tooltip { position: absolute; pointer-events: none; display: flex; flex-direction: column; gap: 2px; max-width: 168px; padding: 6px 10px; border-radius: var(--radius-button); background-color: var(--bg-elevated); border: 1px solid var(--border-interactive); color: var(--fg-primary); z-index: 2; }
  .globe-tooltip__city { font-family: var(--font-sans); font-size: 0.78rem; font-weight: 600; color: var(--fg-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .globe-tooltip__count { font-family: var(--font-mono); font-variant-numeric: tabular-nums; font-size: 0.68rem; color: var(--accent); }
  .globe-presets { display: flex; flex-wrap: wrap; gap: 8px; width: 100%; }
  .globe-preset-btn {
    flex: 1 1 auto; min-height: 44px; min-width: 44px; padding: 10px 12px; border-radius: var(--radius-button);
    border: 1px solid var(--border-interactive); background-color: var(--bg-subtle); color: var(--fg-primary);
    font-family: var(--font-sans); font-size: 0.8125rem; font-weight: 500; line-height: 1.2; cursor: pointer;
    transition: background-color var(--motion-duration-fast) var(--motion-ease), border-color var(--motion-duration-fast) var(--motion-ease);
  }
  .globe-preset-btn:hover { background-color: var(--bg-card); border-color: var(--accent); }
  .globe-preset-btn:focus-visible { outline: 2px solid var(--border-interactive); outline-offset: 2px; }
  .globe-sr-summary { margin: 0; font-family: var(--font-mono); font-variant-numeric: tabular-nums; font-size: 0.7rem; line-height: 1.4; color: var(--fg-muted); }
</style>
