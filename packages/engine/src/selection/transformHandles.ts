import type { Element } from '@whiteboard/schema';
import { type Point, rotatePoint } from '../geometry/math';
import type { Handle } from '../geometry/transform';

export const HANDLE_SCREEN_SIZE = 8;
export const ROTATION_HANDLE_OFFSET = 24;

export interface TransformHandlePositions {
  /** Scene-space positions of the 8 resize handles (rotated with the element). */
  handles: Record<Handle, Point>;
  /** Scene-space position of the rotation handle (above top-center). */
  rotation: Point;
}

export function getTransformHandles(element: Element, zoom: number): TransformHandlePositions {
  const { x, y, width, height, angle } = element;
  const center: Point = [x + width / 2, y + height / 2];
  const local: Record<Handle, Point> = {
    nw: [x, y],
    n: [x + width / 2, y],
    ne: [x + width, y],
    e: [x + width, y + height / 2],
    se: [x + width, y + height],
    s: [x + width / 2, y + height],
    sw: [x, y + height],
    w: [x, y + height / 2],
  };
  const handles = {} as Record<Handle, Point>;
  for (const [key, point] of Object.entries(local) as [Handle, Point][]) {
    handles[key] = angle === 0 ? point : rotatePoint(point, center, angle);
  }
  const rotationLocal: Point = [x + width / 2, y - ROTATION_HANDLE_OFFSET / zoom];
  const rotation = angle === 0 ? rotationLocal : rotatePoint(rotationLocal, center, angle);
  return { handles, rotation };
}

export type HandleHit = { type: 'resize'; handle: Handle } | { type: 'rotation' } | null;

/** Which transform handle (if any) is under `point`? */
export function hitTestHandles(element: Element, point: Point, zoom: number): HandleHit {
  const radius = (HANDLE_SCREEN_SIZE + 4) / zoom;
  const { handles, rotation } = getTransformHandles(element, zoom);
  if (Math.hypot(point[0] - rotation[0], point[1] - rotation[1]) <= radius) {
    return { type: 'rotation' };
  }
  for (const [handle, position] of Object.entries(handles) as [Handle, Point][]) {
    if (Math.hypot(point[0] - position[0], point[1] - position[1]) <= radius) {
      return { type: 'resize', handle };
    }
  }
  return null;
}
