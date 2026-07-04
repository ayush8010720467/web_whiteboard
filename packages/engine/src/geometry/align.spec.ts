import { createRectangle } from '@whiteboard/schema';
import { describe, expect, it } from 'vitest';
import { alignElements, distributeElements } from './align';

function rect(x: number, y: number, w: number, h: number) {
  return createRectangle({ x, y, width: w, height: h });
}

describe('alignElements', () => {
  const elements = [rect(0, 0, 10, 10), rect(50, 20, 20, 30), rect(100, 5, 30, 10)];

  it('aligns left edges', () => {
    const patches = alignElements(elements, 'left');
    expect(patches.map((p) => p.patch.x)).toEqual([0, 0, 0]);
  });

  it('aligns right edges', () => {
    const patches = alignElements(elements, 'right');
    // Rightmost edge = 130.
    expect(patches.map((p) => p.patch.x)).toEqual([120, 110, 100]);
  });

  it('aligns horizontal centers', () => {
    const patches = alignElements(elements, 'centerX');
    // Bounds 0..130 → center 65.
    expect(patches.map((p) => p.patch.x)).toEqual([60, 55, 50]);
  });

  it('aligns top and bottom and middle', () => {
    expect(alignElements(elements, 'top').map((p) => p.patch.y)).toEqual([0, 0, 0]);
    // Bottom edge = 50.
    expect(alignElements(elements, 'bottom').map((p) => p.patch.y)).toEqual([40, 20, 40]);
    // Middle of bounds 0..50 = 25.
    expect(alignElements(elements, 'middle').map((p) => p.patch.y)).toEqual([20, 10, 20]);
  });

  it('single element is a no-op (empty patches)', () => {
    expect(alignElements([rect(5, 5, 10, 10)], 'left')).toEqual([]);
  });
});

describe('distributeElements', () => {
  it('spaces three elements evenly on x', () => {
    const elements = [rect(0, 0, 10, 10), rect(15, 0, 10, 10), rect(90, 0, 10, 10)];
    const patches = distributeElements(elements, 'x');
    // Total span 0..100, occupied 30 → gap (100-30)/2 = 35.
    const xs = new Map(patches.map((p) => [p.id, p.patch.x]));
    expect(xs.get(elements[0]?.id ?? '')).toBeUndefined(); // endpoints stay
    expect(xs.get(elements[1]?.id ?? '')).toBe(45);
  });

  it('fewer than three elements is a no-op', () => {
    const elements = [rect(0, 0, 10, 10), rect(50, 0, 10, 10)];
    expect(distributeElements(elements, 'x')).toEqual([]);
  });
});
