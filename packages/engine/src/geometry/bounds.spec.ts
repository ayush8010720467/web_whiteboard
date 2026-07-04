import { createRectangle } from '@whiteboard/schema';
import { describe, expect, it } from 'vitest';
import { getElementBounds, rectsIntersect } from './bounds';

describe('getElementBounds', () => {
  it('returns the plain bbox for an unrotated element', () => {
    const rect = createRectangle({ x: 10, y: 20, width: 100, height: 50 });
    expect(getElementBounds(rect)).toEqual({ minX: 10, minY: 20, maxX: 110, maxY: 70 });
  });

  it('expands the bbox for a rotated element', () => {
    const rect = createRectangle({ x: 0, y: 0, width: 100, height: 50 });
    const rotated = { ...rect, angle: Math.PI / 2 };
    const b = getElementBounds(rotated);
    // 100x50 rotated 90° about center (50,25) → occupies x:[25,75], y:[-25,75]
    expect(b.minX).toBeCloseTo(25);
    expect(b.maxX).toBeCloseTo(75);
    expect(b.minY).toBeCloseTo(-25);
    expect(b.maxY).toBeCloseTo(75);
  });
});

describe('rectsIntersect', () => {
  it('detects overlap, touch and miss', () => {
    const a = { minX: 0, minY: 0, maxX: 10, maxY: 10 };
    expect(rectsIntersect(a, { minX: 5, minY: 5, maxX: 15, maxY: 15 })).toBe(true);
    expect(rectsIntersect(a, { minX: 10, minY: 0, maxX: 20, maxY: 10 })).toBe(true);
    expect(rectsIntersect(a, { minX: 11, minY: 0, maxX: 20, maxY: 10 })).toBe(false);
  });
});
