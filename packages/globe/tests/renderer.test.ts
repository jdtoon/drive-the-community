import { computeActiveFinalThirdBand } from "@final-third/solar-math";
import { describe, expect, it } from "vitest";
import {
  type GlobeArcEvent,
  type GlobeBeacon,
  type GlobePalette,
  type GlobeRenderState,
  renderGlobeFrame,
  resolveGlobePalette,
} from "../src/renderer.js";

interface DrawCall {
  readonly op: string;
  readonly args: readonly unknown[];
  readonly fillStyle?: string;
  readonly strokeStyle?: string;
  readonly globalAlpha?: number;
}

function createMockCanvasContext(): {
  readonly ctx: CanvasRenderingContext2D;
  readonly calls: DrawCall[];
  readonly gradients: number;
  readonly getGradientCount: () => number;
} {
  const calls: DrawCall[] = [];
  let gradientCount = 0;

  let currentFillStyle = "";
  let currentStrokeStyle = "";
  let currentAlpha = 1;
  const stateStack: { fillStyle: string; strokeStyle: string; globalAlpha: number }[] = [];

  const record = (op: string, args: readonly unknown[]) => {
    calls.push({
      op,
      args,
      fillStyle: currentFillStyle,
      strokeStyle: currentStrokeStyle,
      globalAlpha: currentAlpha,
    });
  };

  const mockCtx = {
    get fillStyle() {
      return currentFillStyle;
    },
    set fillStyle(val: string | CanvasGradient | CanvasPattern) {
      currentFillStyle = typeof val === "string" ? val : "[gradient]";
    },
    get strokeStyle() {
      return currentStrokeStyle;
    },
    set strokeStyle(val: string | CanvasGradient | CanvasPattern) {
      currentStrokeStyle = typeof val === "string" ? val : "[gradient]";
    },
    get globalAlpha() {
      return currentAlpha;
    },
    set globalAlpha(val: number) {
      currentAlpha = val;
    },
    lineWidth: 1,
    lineJoin: "miter" as CanvasLineJoin,
    lineCap: "butt" as CanvasLineCap,
    save() {
      stateStack.push({
        fillStyle: currentFillStyle,
        strokeStyle: currentStrokeStyle,
        globalAlpha: currentAlpha,
      });
      record("save", []);
    },
    restore() {
      const prev = stateStack.pop();
      if (prev) {
        currentFillStyle = prev.fillStyle;
        currentStrokeStyle = prev.strokeStyle;
        currentAlpha = prev.globalAlpha;
      }
      record("restore", []);
    },
    beginPath() {
      record("beginPath", []);
    },
    closePath() {
      record("closePath", []);
    },
    clip() {
      record("clip", []);
    },
    fill() {
      record("fill", []);
    },
    stroke() {
      record("stroke", []);
    },
    moveTo(x: number, y: number) {
      record("moveTo", [x, y]);
    },
    lineTo(x: number, y: number) {
      record("lineTo", [x, y]);
    },
    arc(x: number, y: number, r: number, start: number, end: number) {
      record("arc", [x, y, r, start, end]);
    },
    clearRect(x: number, y: number, w: number, h: number) {
      record("clearRect", [x, y, w, h]);
    },
    fillRect(x: number, y: number, w: number, h: number) {
      record("fillRect", [x, y, w, h]);
    },
    createRadialGradient(
      x0: number,
      y0: number,
      r0: number,
      x1: number,
      y1: number,
      r1: number,
    ): CanvasGradient {
      gradientCount += 1;
      record("createRadialGradient", [x0, y0, r0, x1, y1, r1]);
      return {
        addColorStop(offset: number, color: string) {
          record("addColorStop", [offset, color]);
        },
      } as unknown as CanvasGradient;
    },
  };

  return {
    ctx: mockCtx as unknown as CanvasRenderingContext2D,
    calls,
    gradients: gradientCount,
    getGradientCount: () => gradientCount,
  };
}

const SAMPLE_BEACONS: readonly GlobeBeacon[] = [
  { id: "makkah", label: "Makkah", lat: 21.4225, lon: 39.8262, activeCount: 42, isUserCity: true },
  { id: "cairo", label: "Cairo", lat: 30.0444, lon: 31.2357, activeCount: 19 },
  { id: "tokyo", label: "Tokyo", lat: 35.6762, lon: 139.6503, activeCount: 0 },
  { id: "suva", label: "Suva", lat: -18.1416, lon: 178.4419, activeCount: 7 },
];

const SAMPLE_ARCS: readonly GlobeArcEvent[] = [
  {
    id: "arc-dua",
    kind: "dua",
    from: { lat: 21.4225, lon: 39.8262, label: "Makkah" },
    to: { lat: 30.0444, lon: 31.2357, label: "Cairo" },
    createdAtMs: 1_000,
    durationMs: 2_400,
  },
  {
    id: "arc-ameen",
    kind: "ameen",
    from: { lat: 30.0444, lon: 31.2357, label: "Cairo" },
    to: { lat: 21.4225, lon: 39.8262, label: "Makkah" },
    createdAtMs: 1_000,
    durationMs: 2_400,
  },
];

function makeBaseState(overrides: Partial<GlobeRenderState> = {}): GlobeRenderState {
  const band = computeActiveFinalThirdBand(new Date("2026-12-08T01:30:00Z"));
  return {
    view: {
      centerLon: 35,
      centerLat: 22,
      radius: 160,
      cx: 200,
      cy: 200,
    },
    band,
    beacons: SAMPLE_BEACONS,
    arcs: SAMPLE_ARCS,
    nightMode: false,
    reducedMotion: false,
    elapsedMs: 1_200,
    nowMs: 2_200,
    selectedBeaconId: "makkah",
    hoveredBeaconId: null,
    ...overrides,
  };
}

function assertNoNaNCoords(calls: readonly DrawCall[]): void {
  for (const call of calls) {
    if (
      call.op === "moveTo" ||
      call.op === "lineTo" ||
      call.op === "arc" ||
      call.op === "createRadialGradient" ||
      call.op === "clearRect" ||
      call.op === "fillRect"
    ) {
      for (const arg of call.args) {
        expect(typeof arg).toBe("number");
        expect(Number.isFinite(arg)).toBe(true);
      }
    }
  }
}

describe("globe Canvas 2D renderer", () => {
  it("renders full frame layers cleanly without NaN coordinates", () => {
    const palette: GlobePalette = resolveGlobePalette(null);
    const { ctx, calls, getGradientCount } = createMockCanvasContext();

    renderGlobeFrame(ctx, 400, 400, makeBaseState(), palette);

    const ops = new Set(calls.map((c) => c.op));
    expect(ops.has("beginPath")).toBe(true);
    expect(ops.has("arc")).toBe(true);
    expect(ops.has("clip")).toBe(true);
    expect(ops.has("fill")).toBe(true);
    expect(ops.has("stroke")).toBe(true);
    expect(getGradientCount()).toBeGreaterThanOrEqual(4);
    assertNoNaNCoords(calls);
  });

  it("renders an antimeridian-crossing Final Third band without NaN or coordinate glitches", () => {
    const antimeridianBand = computeActiveFinalThirdBand(new Date("2026-12-08T14:30:00Z"));
    expect(antimeridianBand.meridianCurve.some((pt) => pt.westLon > pt.eastLon)).toBe(true);

    const palette = resolveGlobePalette(null);
    const { ctx, calls } = createMockCanvasContext();
    renderGlobeFrame(
      ctx,
      400,
      400,
      makeBaseState({
        band: antimeridianBand,
        view: { centerLon: 175, centerLat: 0, radius: 160, cx: 200, cy: 200 },
      }),
      palette,
    );

    assertNoNaNCoords(calls);
  });

  it("distinguishes dua vs ameen arc stroke styles", () => {
    const palette = resolveGlobePalette(null);

    const duaMock = createMockCanvasContext();
    renderGlobeFrame(
      duaMock.ctx,
      400,
      400,
      makeBaseState({ arcs: [SAMPLE_ARCS[0] as GlobeArcEvent] }),
      palette,
    );
    const duaStrokes = duaMock.calls.filter((c) => c.op === "stroke").map((c) => c.strokeStyle);
    expect(duaStrokes).toContain(palette.duaStroke);
    expect(duaStrokes).not.toContain(palette.ameenStroke);

    const ameenMock = createMockCanvasContext();
    renderGlobeFrame(
      ameenMock.ctx,
      400,
      400,
      makeBaseState({ arcs: [SAMPLE_ARCS[1] as GlobeArcEvent] }),
      palette,
    );
    const ameenStrokes = ameenMock.calls.filter((c) => c.op === "stroke").map((c) => c.strokeStyle);
    expect(ameenStrokes).toContain(palette.ameenMid);
    expect(ameenStrokes).toContain(palette.ameenStroke);
    expect(ameenStrokes).not.toContain(palette.duaStroke);
  });

  it("switches landmass fill color between daytime and nightMode", () => {
    const palette = resolveGlobePalette(null);

    const dayMock = createMockCanvasContext();
    renderGlobeFrame(dayMock.ctx, 400, 400, makeBaseState({ nightMode: false }), palette);
    const dayLandFills = dayMock.calls.filter(
      (c) => c.op === "fill" && c.fillStyle === palette.landDay,
    );
    expect(dayLandFills.length).toBeGreaterThan(0);
    expect(dayMock.calls.some((c) => c.op === "fill" && c.fillStyle === palette.landNight)).toBe(
      false,
    );

    const nightMock = createMockCanvasContext();
    renderGlobeFrame(nightMock.ctx, 400, 400, makeBaseState({ nightMode: true }), palette);
    const nightLandFills = nightMock.calls.filter(
      (c) => c.op === "fill" && c.fillStyle === palette.landNight,
    );
    expect(nightLandFills.length).toBeGreaterThan(0);
    expect(nightMock.calls.some((c) => c.op === "fill" && c.fillStyle === palette.landDay)).toBe(
      false,
    );
  });

  it("is deterministic under reducedMotion: true and keeps one-shot arcs statically visible", () => {
    const palette = resolveGlobePalette(null);

    const mockA = createMockCanvasContext();
    renderGlobeFrame(
      mockA.ctx,
      400,
      400,
      makeBaseState({
        reducedMotion: true,
        elapsedMs: 100,
        nowMs: 2_000,
      }),
      palette,
    );

    const mockB = createMockCanvasContext();
    renderGlobeFrame(
      mockB.ctx,
      400,
      400,
      makeBaseState({
        reducedMotion: true,
        elapsedMs: 99_999,
        nowMs: 999_999, // well past one-shot durationMs (2400ms)
      }),
      palette,
    );

    expect(mockA.calls).toEqual(mockB.calls);
    // Verify one-shot arcs still rendered strokes even at nowMs = 999_999
    expect(mockB.calls.some((c) => c.op === "stroke" && c.strokeStyle === palette.duaStroke)).toBe(
      true,
    );
    expect(
      mockB.calls.some((c) => c.op === "stroke" && c.strokeStyle === palette.ameenStroke),
    ).toBe(true);
  });
});
