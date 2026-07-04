import type { Element } from '@whiteboard/schema';
import { type Bounds, getElementBounds, rectsIntersect } from '../geometry/bounds';
import type { Scene } from './Scene';

/**
 * Elements whose (rotation-aware) bounds intersect `rect`, in paint order.
 * Linear scan for now — swap the body for a spatial-index query when profiling
 * demands it; callers won't change.
 */
export function getElementsInRect(scene: Scene, rect: Bounds): readonly Element[] {
  return scene.getVisibleElements().filter((el) => rectsIntersect(getElementBounds(el), rect));
}
