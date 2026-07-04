import type { Element, LinearElement, PointBinding } from '@whiteboard/schema';
import { normalizePoints } from '@whiteboard/schema';
import { intersectRayWithShape } from '../geometry/intersection';
import { type Point, rotatePoint } from '../geometry/math';
import type { Scene } from './Scene';

const MIN_GAP = 2;
const MAX_GAP = 32;

/**
 * Arrow ↔ shape binding (Excalidraw's focus/gap model).
 *
 * `focus` is the signed off-center ratio (-1..1) of where the arrow's line
 * aims through the shape: 0 = dead center, ±1 = tangent at the edge. `gap`
 * is the preserved standoff between the endpoint and the outline. Both are
 * position-independent, so endpoints are *derived*, never stored — every
 * shape mutation recomputes them via `updateBoundArrows`.
 */

/** The "focus point" inside the shape the arrow aims at. */
function focusPoint(shape: Element, adjacent: Point, focus: number): Point {
  const center: Point = [shape.x + shape.width / 2, shape.y + shape.height / 2];
  // Work in the shape's local frame so rotation doesn't skew the offset axis.
  const localAdjacent = shape.angle === 0 ? adjacent : rotatePoint(adjacent, center, -shape.angle);
  // Perpendicular offset direction relative to the approach line.
  const dx = center[0] - localAdjacent[0];
  const dy = center[1] - localAdjacent[1];
  const len = Math.hypot(dx, dy) || 1;
  const perp: Point = [-dy / len, dx / len];
  const reach = (Math.abs(perp[0]) * shape.width + Math.abs(perp[1]) * shape.height) / 2;
  const local: Point = [center[0] + perp[0] * focus * reach, center[1] + perp[1] * focus * reach];
  return shape.angle === 0 ? local : rotatePoint(local, center, shape.angle);
}

/** Inverse of focusPoint: recover the focus ratio from a drawn endpoint ray. */
export function captureBinding(shape: Element, adjacent: Point, endpoint: Point): PointBinding {
  const center: Point = [shape.x + shape.width / 2, shape.y + shape.height / 2];
  const localAdjacent = shape.angle === 0 ? adjacent : rotatePoint(adjacent, center, -shape.angle);
  const localEndpoint = shape.angle === 0 ? endpoint : rotatePoint(endpoint, center, -shape.angle);

  const dx = center[0] - localAdjacent[0];
  const dy = center[1] - localAdjacent[1];
  const len = Math.hypot(dx, dy) || 1;
  const perp: Point = [-dy / len, dx / len];
  const reach = (Math.abs(perp[0]) * shape.width + Math.abs(perp[1]) * shape.height) / 2 || 1;
  // Signed distance of the endpoint ray from the center along the perp axis.
  const offset =
    (localEndpoint[0] - center[0]) * perp[0] + (localEndpoint[1] - center[1]) * perp[1];
  const focus = Math.max(-1, Math.min(1, offset / reach));

  const outlineHit = intersectRayWithShape(shape, adjacent, endpoint);
  const gap = outlineHit
    ? Math.max(
        MIN_GAP,
        Math.min(MAX_GAP, Math.hypot(endpoint[0] - outlineHit[0], endpoint[1] - outlineHit[1])),
      )
    : MIN_GAP;

  return { elementId: shape.id, focus, gap };
}

/** Scene position for a bound endpoint, derived fresh from the shape. */
export function deriveBoundEndpoint(shape: Element, adjacent: Point, binding: PointBinding): Point {
  const target = focusPoint(shape, adjacent, binding.focus);
  const hit = intersectRayWithShape(shape, adjacent, target);
  if (!hit) return target;
  const dx = hit[0] - adjacent[0];
  const dy = hit[1] - adjacent[1];
  const len = Math.hypot(dx, dy) || 1;
  return [hit[0] - (dx / len) * binding.gap, hit[1] - (dy / len) * binding.gap];
}

/** Bind one end of an arrow to a shape and maintain the reverse index. */
export function bindArrowEnd(
  scene: Scene,
  arrowId: string,
  end: 'start' | 'end',
  shapeId: string,
): void {
  const arrow = scene.get(arrowId);
  const shape = scene.get(shapeId);
  if (!arrow || !shape || (arrow.type !== 'arrow' && arrow.type !== 'line')) return;

  const { adjacent, endpoint } = arrowEndGeometry(arrow, end);
  const binding = captureBinding(shape, adjacent, endpoint);
  scene.mutate(arrowId, end === 'start' ? { startBinding: binding } : { endBinding: binding });

  const existing = shape.boundElements ?? [];
  if (!existing.some((b) => b.id === arrowId)) {
    scene.mutate(shapeId, { boundElements: [...existing, { id: arrowId, type: 'arrow' }] });
  }
  recomputeArrow(scene, arrowId);
}

export function unbindArrowEnd(scene: Scene, arrowId: string, end: 'start' | 'end'): void {
  const arrow = scene.get(arrowId);
  if (!arrow || (arrow.type !== 'arrow' && arrow.type !== 'line')) return;
  const binding = end === 'start' ? arrow.startBinding : arrow.endBinding;
  scene.mutate(arrowId, end === 'start' ? { startBinding: null } : { endBinding: null });
  if (!binding) return;
  const shape = scene.get(binding.elementId);
  if (!shape?.boundElements) return;
  const otherEnd = end === 'start' ? arrow.endBinding : arrow.startBinding;
  const stillBound = otherEnd?.elementId === binding.elementId;
  if (!stillBound) {
    scene.mutate(binding.elementId, {
      boundElements: shape.boundElements.filter((b) => b.id !== arrowId),
    });
  }
}

/** Recompute endpoints of every arrow bound to `shapeId` (call after mutating it). */
export function updateBoundArrows(scene: Scene, shapeId: string): void {
  const shape = scene.get(shapeId);
  if (!shape?.boundElements) return;
  for (const bound of shape.boundElements) {
    if (bound.type !== 'arrow') continue;
    if (shape.isDeleted) {
      // Shape deleted → detach referencing arrows.
      const arrow = scene.get(bound.id);
      if (arrow && (arrow.type === 'arrow' || arrow.type === 'line')) {
        if (arrow.startBinding?.elementId === shapeId) unbindArrowEnd(scene, bound.id, 'start');
        if (arrow.endBinding?.elementId === shapeId) unbindArrowEnd(scene, bound.id, 'end');
      }
      continue;
    }
    recomputeArrow(scene, bound.id);
  }
}

/** Derive both endpoints (start, then end, then start fixup) and rewrite points. */
export function recomputeArrow(scene: Scene, arrowId: string): void {
  const arrow = scene.get(arrowId);
  if (!arrow || (arrow.type !== 'arrow' && arrow.type !== 'line')) return;

  let points = arrow.points.map((p) => [p[0], p[1]] as [number, number]);
  let origin: Point = [arrow.x, arrow.y];

  const passes: ('start' | 'end' | 'start-fixup')[] = ['start', 'end', 'start-fixup'];
  for (const pass of passes) {
    const end = pass === 'end' ? 'end' : 'start';
    const binding = end === 'start' ? arrow.startBinding : arrow.endBinding;
    if (!binding) continue;
    const shape = scene.get(binding.elementId);
    if (!shape || shape.isDeleted) continue;

    const abs = points.map((p) => [origin[0] + p[0], origin[1] + p[1]] as [number, number]);
    const endpointIdx = end === 'start' ? 0 : abs.length - 1;
    const adjacentIdx = end === 'start' ? 1 : abs.length - 2;
    const adjacent = abs[adjacentIdx];
    if (!adjacent) continue;
    const derived = deriveBoundEndpoint(shape, adjacent, binding);
    abs[endpointIdx] = derived;

    const rel = abs.map((p) => [p[0] - origin[0], p[1] - origin[1]] as [number, number]);
    const normalized = normalizePoints(origin[0], origin[1], rel);
    origin = [normalized.x, normalized.y];
    points = normalized.points;
  }

  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  scene.mutate(arrowId, {
    x: origin[0],
    y: origin[1],
    points,
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
  });
}

function arrowEndGeometry(arrow: LinearElement, end: 'start' | 'end') {
  const points = arrow.points;
  const endpointRel = end === 'start' ? points[0] : points[points.length - 1];
  const adjacentRel = end === 'start' ? points[1] : points[points.length - 2];
  const fallback: [number, number] = [0, 0];
  const ep = endpointRel ?? fallback;
  const ap = adjacentRel ?? fallback;
  return {
    endpoint: [arrow.x + ep[0], arrow.y + ep[1]] as Point,
    adjacent: [arrow.x + ap[0], arrow.y + ap[1]] as Point,
  };
}
