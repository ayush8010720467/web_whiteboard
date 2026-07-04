import type { Bounds } from '../geometry/bounds';
import { getElementBounds } from '../geometry/bounds';
import type { Scene } from '../scene/Scene';

export interface SnapGuide {
  axis: 'vertical' | 'horizontal';
  /** Scene coordinate of the alignment line. */
  position: number;
}

export interface SnapResult {
  dx: number;
  dy: number;
  guides: SnapGuide[];
}

const SNAP_SCREEN_THRESHOLD = 6;

/**
 * Snap a dragged bbox against other elements' edges/centers and the grid.
 * Returns the correction to apply plus alignment guides to draw. The nearest
 * candidate within threshold wins per axis (object and grid compete equally).
 */
export function snapMovingBounds(
  scene: Scene,
  excludeIds: ReadonlySet<string>,
  moving: Bounds,
  zoom: number,
  gridSize: number | null,
): SnapResult {
  const threshold = SNAP_SCREEN_THRESHOLD / zoom;

  const movingXs = [moving.minX, (moving.minX + moving.maxX) / 2, moving.maxX];
  const movingYs = [moving.minY, (moving.minY + moving.maxY) / 2, moving.maxY];

  let bestX: { delta: number; position: number; isGuide: boolean } | null = null;
  let bestY: { delta: number; position: number; isGuide: boolean } | null = null;

  const consider = (
    axis: 'x' | 'y',
    candidate: number,
    movingValues: number[],
    isGuide: boolean,
  ) => {
    for (const value of movingValues) {
      const delta = candidate - value;
      if (Math.abs(delta) > threshold) continue;
      const best = axis === 'x' ? bestX : bestY;
      if (!best || Math.abs(delta) < Math.abs(best.delta)) {
        const entry = { delta, position: candidate, isGuide };
        if (axis === 'x') {
          bestX = entry;
        } else {
          bestY = entry;
        }
      }
    }
  };

  for (const el of scene.getVisibleElements()) {
    if (excludeIds.has(el.id)) continue;
    if (el.type === 'text' && el.containerId) continue;
    const b = getElementBounds(el);
    for (const x of [b.minX, (b.minX + b.maxX) / 2, b.maxX]) consider('x', x, movingXs, true);
    for (const y of [b.minY, (b.minY + b.maxY) / 2, b.maxY]) consider('y', y, movingYs, true);
  }

  if (gridSize && gridSize > 0) {
    // Grid competes for the bbox origin only and is NOT threshold-limited —
    // with the grid on, something always snaps; nearest correction wins.
    const gridX = Math.round(moving.minX / gridSize) * gridSize;
    const gridY = Math.round(moving.minY / gridSize) * gridSize;
    const gxDelta = gridX - moving.minX;
    const gyDelta = gridY - moving.minY;
    if (!bestX || Math.abs(gxDelta) < Math.abs((bestX as { delta: number }).delta)) {
      bestX = { delta: gxDelta, position: gridX, isGuide: false };
    }
    if (!bestY || Math.abs(gyDelta) < Math.abs((bestY as { delta: number }).delta)) {
      bestY = { delta: gyDelta, position: gridY, isGuide: false };
    }
  }

  const resolvedX = bestX as { delta: number; position: number; isGuide: boolean } | null;
  const resolvedY = bestY as { delta: number; position: number; isGuide: boolean } | null;
  const guides: SnapGuide[] = [];
  if (resolvedX?.isGuide) guides.push({ axis: 'vertical', position: resolvedX.position });
  if (resolvedY?.isGuide) guides.push({ axis: 'horizontal', position: resolvedY.position });

  return {
    dx: resolvedX ? resolvedX.delta : 0,
    dy: resolvedY ? resolvedY.delta : 0,
    guides,
  };
}
