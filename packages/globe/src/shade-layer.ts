import type { ActiveBandGeometry } from "@final-third/solar-math";
import { buildGlowRows, type GlowRow, rasterizeNightShade } from "./night-shade.js";
import { type CenterPoint, type GlobeView, shortestLonDelta } from "./projection.js";

/** Low resolution on purpose: upscaling keeps the shade soft and cheap. */
const RASTER_SIZE = 128;
/** Rotation under this is invisible in a soft shade, so the last raster is reused. */
const REUSE_WITHIN_DEG = 0.3;

export interface NightShadeLayer {
  draw(ctx: CanvasRenderingContext2D, view: GlobeView, band: ActiveBandGeometry): void;
}

export function createNightShadeLayer(): NightShadeLayer | null {
  const canvas = document.createElement("canvas");
  canvas.width = RASTER_SIZE;
  canvas.height = RASTER_SIZE;
  const layerCtx = canvas.getContext("2d");
  if (layerCtx === null) return null;
  const image = layerCtx.createImageData(RASTER_SIZE, RASTER_SIZE);

  let lastBand: ActiveBandGeometry | null = null;
  let lastCenter: CenterPoint | null = null;
  let rows: readonly GlowRow[] = [];

  return {
    draw(ctx, view, band) {
      const center = { lon: view.centerLon, lat: view.centerLat };
      const moved =
        lastCenter === null ||
        Math.abs(shortestLonDelta(lastCenter.lon, center.lon)) > REUSE_WITHIN_DEG ||
        Math.abs(lastCenter.lat - center.lat) > REUSE_WITHIN_DEG;
      if (band !== lastBand || moved) {
        if (band !== lastBand) rows = buildGlowRows(band);
        rasterizeNightShade(image.data, RASTER_SIZE, band, rows, center);
        layerCtx.putImageData(image, 0, 0);
        lastBand = band;
        lastCenter = center;
      }
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      const { cx, cy, radius } = view;
      ctx.drawImage(canvas, cx - radius, cy - radius, radius * 2, radius * 2);
      ctx.restore();
    },
  };
}
