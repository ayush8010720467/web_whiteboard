import type { Element } from '@whiteboard/schema';
import { type Point, rotatePoint } from './math';

export type Handle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export interface ResizeOptions {
  lockAspect?: boolean;
  aboutCenter?: boolean;
}

export interface TransformPatch {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  angle?: number;
}

type Box = Pick<Element, 'x' | 'y' | 'width' | 'height' | 'angle'>;

const OPPOSITE: Record<Handle, Handle> = {
  nw: 'se',
  n: 's',
  ne: 'sw',
  e: 'w',
  se: 'nw',
  s: 'n',
  sw: 'ne',
  w: 'e',
};

/** Local-space position of a handle on the unrotated box. */
function handlePoint(box: Box, handle: Handle): Point {
  const x = handle.includes('w')
    ? box.x
    : handle.includes('e')
      ? box.x + box.width
      : box.x + box.width / 2;
  const y = handle.includes('n')
    ? box.y
    : handle.includes('s')
      ? box.y + box.height
      : box.y + box.height / 2;
  return [x, y];
}

/**
 * Resize `element` by dragging `handle` to `pointer` (scene coords).
 *
 * The pointer is transformed into the element's local (unrotated) frame where
 * resizing is axis-aligned against the fixed opposite handle; the new center
 * is then solved so the fixed handle's SCENE position is unchanged. Negative
 * extents flip and normalize — stored width/height stay positive.
 */
export function resizeElement(
  element: Box,
  handle: Handle,
  pointer: Point,
  options: ResizeOptions = {},
): TransformPatch {
  const center: Point = [element.x + element.width / 2, element.y + element.height / 2];
  const local = rotatePoint(pointer, center, -element.angle);
  const fixed = handlePoint(element, OPPOSITE[handle]);

  const movesX = handle.includes('e') || handle.includes('w');
  const movesY = handle.includes('n') || handle.includes('s');

  // Signed extents from the anchor toward the dragged handle. About-center
  // resizing anchors at the center and doubles the reach.
  let extentX: number;
  let extentY: number;
  if (options.aboutCenter) {
    extentX = movesX ? (local[0] - center[0]) * 2 : element.width;
    extentY = movesY ? (local[1] - center[1]) * 2 : element.height;
  } else {
    extentX = movesX ? local[0] - fixed[0] : signedExtent(element.x, element.width, fixed[0]);
    extentY = movesY ? local[1] - fixed[1] : signedExtent(element.y, element.height, fixed[1]);
  }

  if (options.lockAspect && element.width > 0 && element.height > 0) {
    const ratio = element.width / element.height;
    const fromX = Math.abs(extentX) / ratio;
    const fromY = Math.abs(extentY);
    if ((movesX && !movesY) || (movesX && movesY && fromX > fromY)) {
      extentY = (Math.abs(extentX) / ratio) * Math.sign(extentY || 1);
    } else {
      extentX = Math.abs(extentY) * ratio * Math.sign(extentX || 1);
    }
  }

  const width = Math.abs(extentX);
  const height = Math.abs(extentY);

  if (options.aboutCenter) {
    return { x: center[0] - width / 2, y: center[1] - height / 2, width, height };
  }

  // New local rect (old-center frame), anchored at the fixed handle.
  const localX = extentX >= 0 ? fixed[0] : fixed[0] + extentX;
  const localY = extentY >= 0 ? fixed[1] : fixed[1] + extentY;

  // Where the fixed handle sits within the new rect (corner/edge-midpoint).
  const fixedInNew: Point = [
    !movesX ? localX + width / 2 : fixed[0] <= localX ? localX : localX + width,
    !movesY ? localY + height / 2 : fixed[1] <= localY ? localY : localY + height,
  ];
  // Edge handles keep the fixed edge-midpoint pinned on the moving axis too.
  if (movesX && !movesY) fixedInNew[1] = localY + height / 2;
  if (movesY && !movesX) fixedInNew[0] = localX + width / 2;

  const newCenterLocal: Point = [localX + width / 2, localY + height / 2];
  const fixedScene = rotatePoint(fixed, center, element.angle);
  const offset = rotatePoint(
    [fixedInNew[0] - newCenterLocal[0], fixedInNew[1] - newCenterLocal[1]],
    [0, 0],
    element.angle,
  );
  const newCenter: Point = [fixedScene[0] - offset[0], fixedScene[1] - offset[1]];

  return { x: newCenter[0] - width / 2, y: newCenter[1] - height / 2, width, height };
}

/** Signed extent of the untouched axis, oriented away from the fixed handle. */
function signedExtent(origin: number, size: number, fixedCoord: number): number {
  if (fixedCoord === origin + size) return -size;
  return size;
}

const SNAP_STEP = (15 * Math.PI) / 180;

/**
 * Rotate `element` from a grab point to the current pointer.
 * `startAngle` is the element angle when the gesture began.
 */
export function rotateElement(
  element: Pick<Element, 'x' | 'y' | 'width' | 'height'>,
  grabStart: Point,
  pointer: Point,
  startAngle: number,
  snap: boolean,
): TransformPatch {
  const center: Point = [element.x + element.width / 2, element.y + element.height / 2];
  const a0 = Math.atan2(grabStart[1] - center[1], grabStart[0] - center[0]);
  const a1 = Math.atan2(pointer[1] - center[1], pointer[0] - center[0]);
  let angle = startAngle + (a1 - a0);
  if (snap) angle = Math.round(angle / SNAP_STEP) * SNAP_STEP;
  // Normalize to (-π, π] for stable storage.
  while (angle > Math.PI) angle -= 2 * Math.PI;
  while (angle <= -Math.PI) angle += 2 * Math.PI;
  return { angle };
}
