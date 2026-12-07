/**
 * Client-side Zero-PII 9:16 Night Card renderer (Screen 07).
 * Draws directly to <canvas> — 100% offline-capable, zero dua text or personal identity.
 */

export function drawShareCardCanvas(canvas, options = {}) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const width = 270;
  const height = 480;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const isEmpty = Boolean(options.empty);

  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, "#08090D");
  bg.addColorStop(0.55, "#050507");
  bg.addColorStop(1, "#100B0B");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural border + corner ticks
  ctx.strokeStyle = "#252936";
  ctx.lineWidth = 1;
  ctx.strokeRect(14, 14, width - 28, height - 28);

  ctx.strokeStyle = "rgba(221, 160, 130, 0.72)";
  const t = 12;
  const corners = [
    [14, 14, 1, 1],
    [width - 14, 14, -1, 1],
    [14, height - 14, 1, -1],
    [width - 14, height - 14, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * t);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * t, cy);
    ctx.stroke();
  }

  // Astrolabe celestial rings
  const ax = width / 2;
  const ay = 182;
  const ar = 66;
  ctx.strokeStyle = "rgba(201, 215, 236, 0.25)";
  ctx.beginPath();
  ctx.arc(ax, ay, ar + 14, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "#DDA082";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(ax, ay, ar, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();

  ctx.fillStyle = "#F3D3C3";
  ctx.beginPath();
  ctx.arc(ax + Math.cos(Math.PI * 1.68) * ar, ay + Math.sin(Math.PI * 1.68) * ar, 3.5, 0, 6.29);
  ctx.fill();

  // Header & Arabic brand mark
  ctx.fillStyle = "#8F99AD";
  ctx.font = '500 9px "IBM Plex Mono", monospace';
  ctx.textAlign = "center";
  ctx.fillText("THE FINAL THIRD · THULUTH", ax, 48);

  ctx.fillStyle = "#DDA082";
  ctx.font = '600 22px "Noto Naskh Arabic", serif';
  ctx.fillText("ثلث", ax, 78);

  // Main milestone metric
  ctx.fillStyle = "#F2F4F8";
  ctx.font = '400 24px "Instrument Serif", Georgia, serif';
  ctx.fillText(isEmpty ? "Awake in the quiet third." : "18 quiet Ameens tonight.", ax, 286);

  ctx.fillStyle = "#B8C0CF";
  ctx.font = '400 12px "Inter", sans-serif';
  ctx.fillText(
    isEmpty ? "Johannesburg · 02:34 – 04:51" : "Reaching 7 cities across the band",
    ax,
    312,
  );

  // Divider
  ctx.strokeStyle = "#252936";
  ctx.beginPath();
  ctx.moveTo(46, 344);
  ctx.lineTo(width - 46, 344);
  ctx.stroke();

  ctx.fillStyle = "#74CFAF";
  ctx.font = '500 10px "IBM Plex Mono", monospace';
  ctx.fillText("ZERO DUA TEXT · ZERO PII", ax, 376);

  ctx.fillStyle = "#8F99AD";
  ctx.font = '400 10px "IBM Plex Mono", monospace';
  ctx.fillText("FINAL THIRD · 03:12 LOCAL", ax, 434);
}
