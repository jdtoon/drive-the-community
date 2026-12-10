import type { GlobeView } from "./projection.js";

export function drawStarfield(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  view: GlobeView,
  color: string,
): void {
  ctx.save();
  ctx.fillStyle = color;
  for (let i = 0; i < 24; i += 1) {
    const sx = ((i * 137.5 + 29) % 100) * 0.01 * w;
    const sy = ((i * 73.1 + 17) % 100) * 0.01 * h;
    if (Math.hypot(sx - view.cx, sy - view.cy) < view.radius * 1.08) continue;
    ctx.globalAlpha = i % 3 === 0 ? 0.34 : 0.16;
    ctx.beginPath();
    ctx.arc(sx, sy, i % 4 === 0 ? 1.1 : 0.75, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawSphereShading(ctx: CanvasRenderingContext2D, view: GlobeView): void {
  const { cx, cy, radius: r } = view;
  const limb = ctx.createRadialGradient(cx - r * 0.18, cy - r * 0.18, r * 0.45, cx, cy, r);
  limb.addColorStop(0, "rgba(0, 0, 0, 0)");
  limb.addColorStop(0.75, "rgba(4, 7, 13, 0.18)");
  limb.addColorStop(1, "rgba(2, 4, 9, 0.62)");
  ctx.fillStyle = limb;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
}
