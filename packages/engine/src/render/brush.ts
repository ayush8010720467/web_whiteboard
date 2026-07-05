import type { Element } from '@whiteboard/schema';
import type { Point } from '../geometry/math';

export interface Stamp {
  point: Point;
  pressure: number;
}

/**
 * Resample a polyline into stamps at fixed arc-length spacing — the core of
 * every stamped brush. Pressure interpolates between input samples.
 */
export function stampPositions(
  points: readonly Point[],
  spacing: number,
  pressures: readonly number[] = [],
): Stamp[] {
  const first = points[0];
  if (!first) return [];
  const pressureAt = (i: number) => pressures[i] ?? 0.5;
  if (points.length === 1) {
    return [{ point: [first[0], first[1]], pressure: pressureAt(0) }];
  }

  const stamps: Stamp[] = [{ point: [first[0], first[1]], pressure: pressureAt(0) }];
  let carry = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (!a || !b) continue;
    const segment = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (segment === 0) continue;
    let travelled = spacing - carry;
    while (travelled <= segment) {
      const t = travelled / segment;
      stamps.push({
        point: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
        pressure: pressureAt(i - 1) + (pressureAt(i) - pressureAt(i - 1)) * t,
      });
      travelled += spacing;
    }
    carry = segment - (travelled - spacing);
  }
  return stamps;
}

/** Tiny deterministic PRNG — stable scatter across redraws (like rough.js seeds). */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface ChalkDab {
  point: Point;
  radius: number;
  alpha: number;
}

/** Deterministic cluster of dabs around a stamp center (chalk/foliage brush). */
export function chalkScatter(
  center: Point,
  brushRadius: number,
  count: number,
  seed: number,
): ChalkDab[] {
  const rand = mulberry32(seed);
  const dabs: ChalkDab[] = [];
  for (let i = 0; i < count; i++) {
    const angle = rand() * Math.PI * 2;
    const distance = Math.sqrt(rand()) * brushRadius * 0.9;
    dabs.push({
      point: [center[0] + Math.cos(angle) * distance, center[1] + Math.sin(angle) * distance],
      radius: brushRadius * (0.08 + rand() * 0.22),
      alpha: 0.35 + rand() * 0.45,
    });
  }
  return dabs;
}

/**
 * Paint a marker/airbrush/chalk stroke (local coords). Ink is handled by
 * perfect-freehand elsewhere.
 */
export function renderBrushStroke(ctx: CanvasRenderingContext2D, element: Element): void {
  if (element.type !== 'freedraw' || element.brush === 'ink') return;
  const size = element.strokeWidth * 2; // radius in scene units
  const color = element.strokeColor;

  if (element.brush === 'marker') {
    // Constant-width round stroke — solid painting workhorse.
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = size * 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const start = element.points[0];
    if (!start) return;
    if (element.points.length === 1) {
      ctx.beginPath();
      ctx.arc(start[0], start[1], size, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.beginPath();
    ctx.moveTo(start[0], start[1]);
    for (const [x, y] of element.points.slice(1)) {
      ctx.lineTo(x, y);
    }
    ctx.stroke();
    return;
  }

  if (element.brush === 'airbrush') {
    // Soft radial stamps with low flow — overlapping builds up coverage.
    const stamps = stampPositions(element.points, Math.max(1, size * 0.35), element.pressures);
    for (const stamp of stamps) {
      const radius = size * (0.6 + stamp.pressure * 0.8);
      const gradient = ctx.createRadialGradient(
        stamp.point[0],
        stamp.point[1],
        0,
        stamp.point[0],
        stamp.point[1],
        radius,
      );
      gradient.addColorStop(0, color);
      gradient.addColorStop(1, `${color}00`); // transparent edge (8-digit hex)
      ctx.globalAlpha = 0.09;
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(stamp.point[0], stamp.point[1], radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    return;
  }

  // Chalk: deterministic dab clusters along the path.
  const stamps = stampPositions(element.points, Math.max(2, size * 0.5), element.pressures);
  ctx.fillStyle = color;
  stamps.forEach((stamp, i) => {
    for (const dab of chalkScatter(stamp.point, size, 6, element.seed + i * 7919)) {
      ctx.globalAlpha = dab.alpha;
      ctx.beginPath();
      ctx.arc(dab.point[0], dab.point[1], dab.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  ctx.globalAlpha = 1;
}
