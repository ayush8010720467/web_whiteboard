import type { Element } from '@whiteboard/schema';
import { type Point, rotatePoint } from './math';

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** Axis-aligned bbox in scene coords, accounting for rotation. */
export function getElementBounds(element: Element): Bounds {
  const { x, y, width, height, angle } = element;
  if (angle === 0) {
    return { minX: x, minY: y, maxX: x + width, maxY: y + height };
  }
  const center: Point = [x + width / 2, y + height / 2];
  const corners: Point[] = [
    [x, y],
    [x + width, y],
    [x + width, y + height],
    [x, y + height],
  ];
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const corner of corners) {
    const [cx, cy] = rotatePoint(corner, center, angle);
    minX = Math.min(minX, cx);
    minY = Math.min(minY, cy);
    maxX = Math.max(maxX, cx);
    maxY = Math.max(maxY, cy);
  }
  return { minX, minY, maxX, maxY };
}

export function rectsIntersect(a: Bounds, b: Bounds): boolean {
  return a.minX <= b.maxX && b.minX <= a.maxX && a.minY <= b.maxY && b.minY <= a.maxY;
}
