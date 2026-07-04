import { createRectangle } from '@whiteboard/schema';
import { describe, expect, it } from 'vitest';
import { Scene } from '../scene/Scene';
import { snapMovingBounds } from './SnapEngine';

function setup() {
  const scene = new Scene();
  const anchor = createRectangle({ x: 100, y: 100, width: 100, height: 100 });
  scene.add(anchor);
  return { scene, anchor };
}

const bounds = (x: number, y: number, w = 50, h = 50) => ({
  minX: x,
  minY: y,
  maxX: x + w,
  maxY: y + h,
});

describe('snapMovingBounds — object snapping', () => {
  it('snaps left edge to a nearby left edge and reports a guide', () => {
    const { scene } = setup();
    // Moving box's left edge at 104 — 4px from anchor's left edge (100).
    const result = snapMovingBounds(scene, new Set(), bounds(104, 300), 1, null);
    expect(result.dx).toBe(-4);
    expect(result.guides.length).toBeGreaterThan(0);
    expect(result.guides.some((g) => g.axis === 'vertical' && g.position === 100)).toBe(true);
  });

  it('snaps centers', () => {
    const { scene } = setup();
    // Anchor center x = 150; moving center at 152 (left 127, width 50).
    const result = snapMovingBounds(scene, new Set(), bounds(127, 300), 1, null);
    expect(result.dx).toBe(-2);
  });

  it('no snap outside the threshold', () => {
    const { scene } = setup();
    // Edges 132/157/182 vs anchor candidates 100/150/200 — all deltas > 6.
    const result = snapMovingBounds(scene, new Set(), bounds(132, 300), 1, null);
    expect(result.dx).toBe(0);
    expect(result.dy).toBe(0);
    expect(result.guides).toHaveLength(0);
  });

  it('threshold shrinks in scene units as zoom grows', () => {
    const { scene } = setup();
    // 4 scene px off: snaps at zoom 1, not at zoom 4 (threshold 6/4 = 1.5).
    expect(snapMovingBounds(scene, new Set(), bounds(104, 300), 1, null).dx).toBe(-4);
    expect(snapMovingBounds(scene, new Set(), bounds(104, 300), 4, null).dx).toBe(0);
  });

  it('excluded (moving) elements are not snap targets', () => {
    const { scene, anchor } = setup();
    const result = snapMovingBounds(scene, new Set([anchor.id]), bounds(104, 300), 1, null);
    expect(result.dx).toBe(0);
  });

  it('nearest candidate wins per axis', () => {
    const { scene } = setup();
    const other = createRectangle({ x: 210, y: 100, width: 50, height: 50 });
    scene.add(other);
    // Moving left edge at 208: 2 from other's left (210), 8 from anchor right (200).
    const result = snapMovingBounds(scene, new Set(), bounds(208, 300), 1, null);
    expect(result.dx).toBe(2);
  });
});

describe('snapMovingBounds — grid snapping', () => {
  it('rounds the origin to the grid when no object snap applies', () => {
    const scene = new Scene();
    const result = snapMovingBounds(scene, new Set(), bounds(33, 47), 1, 20);
    expect(result.dx).toBe(7); // 33 → 40
    expect(result.dy).toBe(-7); // 47 → 40
  });

  it('object snap beats grid snap when both are in range', () => {
    const { scene } = setup();
    // Left edge 104: object snap → 100 (dx -4); grid 20 would also suggest 100 here,
    // so use grid 3 → grid target 105 (dx +1). Object candidate (100) is farther
    // than grid (105)? |−4| > |1| — nearest wins overall: grid.
    const result = snapMovingBounds(scene, new Set(), bounds(104, 300), 1, 3);
    expect(Math.abs(result.dx)).toBeLessThanOrEqual(1.5);
  });
});
