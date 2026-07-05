import type { Element } from '@whiteboard/schema';
import {
  distanceToPolygon,
  distanceToSegment,
  ellipseOutlineDistance,
  isInsidePolygon,
} from '../geometry/distance';
import { type Point, rotatePoint } from '../geometry/math';
import type { Scene } from '../scene/Scene';

function hasFill(element: Element): boolean {
  return element.backgroundColor !== 'transparent' && element.fillStyle !== 'none';
}

/** Rect corners in local coords. */
function rectOutline(element: Element): Point[] {
  const { x, y, width, height } = element;
  return [
    [x, y],
    [x + width, y],
    [x + width, y + height],
    [x, y + height],
  ];
}

function diamondOutline(element: Element): Point[] {
  const { x, y, width, height } = element;
  return [
    [x + width / 2, y],
    [x + width, y + height / 2],
    [x + width / 2, y + height],
    [x, y + height / 2],
  ];
}

/**
 * Does `point` (scene coords) hit `element` within `tolerance`?
 * Hollow shapes hit on the outline only; filled shapes also hit inside.
 */
export function hitTest(element: Element, point: Point, tolerance: number): boolean {
  const center: Point = [element.x + element.width / 2, element.y + element.height / 2];
  const local = element.angle === 0 ? point : rotatePoint(point, center, -element.angle);

  switch (element.type) {
    case 'rectangle': {
      const outline = rectOutline(element);
      if (distanceToPolygon(local, outline) <= tolerance) return true;
      return hasFill(element) && isInsidePolygon(local, outline);
    }
    case 'diamond': {
      const outline = diamondOutline(element);
      if (distanceToPolygon(local, outline) <= tolerance) return true;
      return hasFill(element) && isInsidePolygon(local, outline);
    }
    case 'ellipse': {
      const distance = ellipseOutlineDistance(local, center, element.width / 2, element.height / 2);
      if (Math.abs(distance) <= tolerance) return true;
      return hasFill(element) && distance < 0;
    }
    case 'line':
    case 'arrow': {
      // Points are relative to x/y; test each segment (no rotation for linear).
      for (let i = 0; i < element.points.length - 1; i++) {
        const a = element.points[i];
        const b = element.points[i + 1];
        if (!a || !b) continue;
        const segA: Point = [element.x + a[0], element.y + a[1]];
        const segB: Point = [element.x + b[0], element.y + b[1]];
        if (distanceToSegment(point, segA, segB) <= tolerance) return true;
      }
      return false;
    }
    case 'text':
      // Text hits anywhere on its bbox.
      return isInsidePolygon(local, rectOutline(element));
    case 'image':
      // Images hit anywhere on their bbox.
      return isInsidePolygon(local, rectOutline(element));
    case 'paintlayer':
      // Paint layers select by their border (like frames) so painting and
      // selecting content on top stay unobstructed.
      return distanceToPolygon(local, rectOutline(element)) <= tolerance;
    case 'frame':
      // Frames select by their border only — content stays clickable.
      return distanceToPolygon(local, rectOutline(element)) <= tolerance;
    case 'freedraw': {
      const pad = tolerance + element.strokeWidth * 2;
      for (let i = 0; i < element.points.length - 1; i++) {
        const a = element.points[i];
        const b = element.points[i + 1];
        if (!a || !b) continue;
        const segA: Point = [element.x + a[0], element.y + a[1]];
        const segB: Point = [element.x + b[0], element.y + b[1]];
        if (distanceToSegment(point, segA, segB) <= pad) return true;
      }
      return false;
    }
  }
}

/**
 * Shape a released arrow endpoint should bind to: outline within `tolerance`
 * OR anywhere inside — hollow shapes bind from their interior too.
 */
export function findBindableShape(scene: Scene, point: Point, tolerance: number): Element | null {
  const elements = scene.getVisibleElements();
  for (let i = elements.length - 1; i >= 0; i--) {
    const element = elements[i];
    if (!element || element.locked) continue;
    if (element.type === 'line' || element.type === 'arrow') continue;
    const center: Point = [element.x + element.width / 2, element.y + element.height / 2];
    const local = element.angle === 0 ? point : rotatePoint(point, center, -element.angle);
    switch (element.type) {
      case 'rectangle': {
        const outline = rectOutline(element);
        if (distanceToPolygon(local, outline) <= tolerance || isInsidePolygon(local, outline)) {
          return element;
        }
        break;
      }
      case 'diamond': {
        const outline = diamondOutline(element);
        if (distanceToPolygon(local, outline) <= tolerance || isInsidePolygon(local, outline)) {
          return element;
        }
        break;
      }
      case 'ellipse': {
        const distance = ellipseOutlineDistance(
          local,
          center,
          element.width / 2,
          element.height / 2,
        );
        if (distance <= tolerance) return element;
        break;
      }
    }
  }
  return null;
}

/**
 * Topmost non-locked, non-deleted element at `point`, or null. Contained text
 * is transparent to clicks — selection targets its container (edit via
 * double-click).
 */
export function hitTestScene(scene: Scene, point: Point, tolerance: number): Element | null {
  const elements = scene.getVisibleElements();
  for (let i = elements.length - 1; i >= 0; i--) {
    const element = elements[i];
    if (!element || element.locked) continue;
    if (element.type === 'text' && element.containerId) continue;
    if (hitTest(element, point, tolerance)) return element;
  }
  return null;
}
