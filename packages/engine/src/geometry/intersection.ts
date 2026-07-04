import type { Element } from '@whiteboard/schema';
import { type Point, rotatePoint } from './math';

/**
 * Intersect the ray `from` → `toward` with a shape's outline, in scene space.
 * Returns the intersection closest to `from`, or null on a miss. Rotated
 * shapes are handled by solving in the shape's local (unrotated) frame.
 */
export function intersectRayWithShape(shape: Element, from: Point, toward: Point): Point | null {
  const center: Point = [shape.x + shape.width / 2, shape.y + shape.height / 2];
  const localFrom = shape.angle === 0 ? from : rotatePoint(from, center, -shape.angle);
  const localToward = shape.angle === 0 ? toward : rotatePoint(toward, center, -shape.angle);

  let hit: Point | null = null;
  switch (shape.type) {
    case 'rectangle':
      hit = intersectRayWithPolygon(localFrom, localToward, [
        [shape.x, shape.y],
        [shape.x + shape.width, shape.y],
        [shape.x + shape.width, shape.y + shape.height],
        [shape.x, shape.y + shape.height],
      ]);
      break;
    case 'diamond':
      hit = intersectRayWithPolygon(localFrom, localToward, [
        [shape.x + shape.width / 2, shape.y],
        [shape.x + shape.width, shape.y + shape.height / 2],
        [shape.x + shape.width / 2, shape.y + shape.height],
        [shape.x, shape.y + shape.height / 2],
      ]);
      break;
    case 'ellipse':
      hit = intersectRayWithEllipse(
        localFrom,
        localToward,
        center,
        shape.width / 2,
        shape.height / 2,
      );
      break;
    default:
      return null;
  }
  if (!hit) return null;
  return shape.angle === 0 ? hit : rotatePoint(hit, center, shape.angle);
}

function intersectRayWithPolygon(from: Point, toward: Point, polygon: Point[]): Point | null {
  const dx = toward[0] - from[0];
  const dy = toward[1] - from[1];
  let bestT = Number.POSITIVE_INFINITY;
  let best: Point | null = null;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    if (!a || !b) continue;
    const ex = b[0] - a[0];
    const ey = b[1] - a[1];
    const denom = dx * ey - dy * ex;
    if (Math.abs(denom) < 1e-12) continue;
    const t = ((a[0] - from[0]) * ey - (a[1] - from[1]) * ex) / denom;
    const u = ((a[0] - from[0]) * dy - (a[1] - from[1]) * dx) / denom;
    if (t >= 0 && u >= 0 && u <= 1 && t < bestT) {
      bestT = t;
      best = [from[0] + t * dx, from[1] + t * dy];
    }
  }
  return best;
}

function intersectRayWithEllipse(
  from: Point,
  toward: Point,
  center: Point,
  rx: number,
  ry: number,
): Point | null {
  if (rx <= 0 || ry <= 0) return null;
  // Normalize into unit-circle space.
  const ox = (from[0] - center[0]) / rx;
  const oy = (from[1] - center[1]) / ry;
  const dx = (toward[0] - from[0]) / rx;
  const dy = (toward[1] - from[1]) / ry;
  const a = dx * dx + dy * dy;
  const b = 2 * (ox * dx + oy * dy);
  const c = ox * ox + oy * oy - 1;
  const disc = b * b - 4 * a * c;
  if (disc < 0 || a === 0) return null;
  const sqrtDisc = Math.sqrt(disc);
  const t1 = (-b - sqrtDisc) / (2 * a);
  const t2 = (-b + sqrtDisc) / (2 * a);
  const t = t1 >= 0 ? t1 : t2 >= 0 ? t2 : null;
  if (t === null) return null;
  return [from[0] + t * (toward[0] - from[0]), from[1] + t * (toward[1] - from[1])];
}
