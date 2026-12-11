export interface LaserPoint {
  x: number;
  y: number;
  time: number;
}

export const LASER_LIFETIME_MS = 850;

export function pruneLaserPoints(points: LaserPoint[], now: number): LaserPoint[] {
  return points.filter((pt) => now - pt.time <= LASER_LIFETIME_MS);
}

export function drawLaserTrail(
  ctx: CanvasRenderingContext2D,
  points: LaserPoint[],
  now: number,
  color = '#FF4D4D'
): void {
  const active = pruneLaserPoints(points, now);
  if (active.length === 0) return;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 1; i < active.length; i++) {
    const prev = active[i - 1];
    const curr = active[i];
    const age = now - curr.time;
    const alpha = Math.max(0, 1 - age / LASER_LIFETIME_MS);
    if (alpha <= 0.01) continue;

    // Outer glow
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha * 0.35;
    ctx.lineWidth = 14 * alpha + 3;
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(curr.x, curr.y);
    ctx.stroke();

    // Inner bright core
    ctx.strokeStyle = '#FFF5F5';
    ctx.globalAlpha = alpha * 0.92;
    ctx.lineWidth = 4.5 * alpha + 1;
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(curr.x, curr.y);
    ctx.stroke();
  }

  // Head dot
  const head = active[active.length - 1];
  const headAlpha = Math.max(0, 1 - (now - head.time) / LASER_LIFETIME_MS);
  if (headAlpha > 0.05) {
    const grad = ctx.createRadialGradient(head.x, head.y, 1, head.x, head.y, 22);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.35, color);
    grad.addColorStop(1, 'rgba(255,77,77,0)');
    ctx.globalAlpha = headAlpha;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(head.x, head.y, 22, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
