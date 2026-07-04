import type { Element } from '@whiteboard/schema';
import { distanceToPolygon, ellipseOutlineDistance, isInsidePolygon } from '../geometry/distance';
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
  }
}

/** Topmost non-locked, non-deleted element at `point`, or null. */
export function hitTestScene(scene: Scene, point: Point, tolerance: number): Element | null {
  const elements = scene.getVisibleElements();
  for (let i = elements.length - 1; i >= 0; i--) {
    const element = elements[i];
    if (!element || element.locked) continue;
    if (hitTest(element, point, tolerance)) return element;
  }
  return null;
}
