import type { Point } from './math';

/** Distance from point `p` to the segment `a`–`b`. */
export function distanceToSegment(p: Point, a: Point, b: Point): number {
  const abx = b[0] - a[0];
  const aby = b[1] - a[1];
  const lengthSq = abx * abx + aby * aby;
  if (lengthSq === 0) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  let t = ((p[0] - a[0]) * abx + (p[1] - a[1]) * aby) / lengthSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - (a[0] + t * abx), p[1] - (a[1] + t * aby));
}

/** Distance from `p` to the closed polygon outline given by `points`. */
export function distanceToPolygon(p: Point, points: readonly Point[]): number {
  let min = Number.POSITIVE_INFINITY;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    if (!a || !b) continue;
    min = Math.min(min, distanceToSegment(p, a, b));
  }
  return min;
}

/** Point-in-polygon (ray casting). */
export function isInsidePolygon(p: Point, points: readonly Point[]): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i];
    const b = points[j];
    if (!a || !b) continue;
    if (a[1] > p[1] !== b[1] > p[1]) {
      const xCross = ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0];
      if (p[0] < xCross) inside = !inside;
    }
  }
  return inside;
}

/**
 * Approximate signed distance from `p` to an axis-aligned ellipse outline
 * centered at `c` with radii `rx`, `ry`. Negative = inside.
 */
export function ellipseOutlineDistance(p: Point, c: Point, rx: number, ry: number): number {
  if (rx <= 0 || ry <= 0) return Math.hypot(p[0] - c[0], p[1] - c[1]);
  const dx = p[0] - c[0];
  const dy = p[1] - c[1];
  // Normalized radial value: 1 exactly on the outline.
  const t = Math.hypot(dx / rx, dy / ry);
  if (t === 0) return -Math.min(rx, ry);
  // Distance from p to where the center→p ray crosses the outline — a good
  // tolerance approximation for hit testing at any zoom.
  return (Math.hypot(dx, dy) / t) * (t - 1);
}
