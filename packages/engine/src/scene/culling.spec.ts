import { createRectangle } from '@whiteboard/schema';
import { describe, expect, it } from 'vitest';
import { getElementsInRect } from './culling';
import { Scene } from './Scene';

describe('getElementsInRect', () => {
  it('returns only elements intersecting the rect', () => {
    const scene = new Scene();
    const inside = createRectangle({ x: 10, y: 10, width: 20, height: 20 });
    const outside = createRectangle({ x: 5000, y: 5000, width: 20, height: 20 });
    const straddling = createRectangle({ x: 90, y: 0, width: 40, height: 40 });
    scene.add(inside);
    scene.add(outside);
    scene.add(straddling);

    const rect = { minX: 0, minY: 0, maxX: 100, maxY: 100 };
    const ids = getElementsInRect(scene, rect).map((e) => e.id);
    expect(ids).toContain(inside.id);
    expect(ids).toContain(straddling.id);
    expect(ids).not.toContain(outside.id);
  });

  it('accounts for rotation when culling', () => {
    const scene = new Scene();
    // Tall thin rect far right of the rect, but rotated 90° it swings into view.
    const rotated = {
      ...createRectangle({ x: 120, y: -100, width: 10, height: 300 }),
      angle: Math.PI / 2,
    };
    scene.add(rotated);
    const rect = { minX: 0, minY: 0, maxX: 100, maxY: 100 };
    expect(getElementsInRect(scene, rect)).toHaveLength(1);
  });

  it('skips tombstoned elements', () => {
    const scene = new Scene();
    const el = createRectangle({ x: 0, y: 0, width: 10, height: 10 });
    scene.add(el);
    scene.mutate(el.id, { isDeleted: true });
    expect(getElementsInRect(scene, { minX: 0, minY: 0, maxX: 100, maxY: 100 })).toHaveLength(0);
  });
});
