import { describe, expect, it } from 'vitest';
import {
  createArrow,
  createLine,
  ElementSchema,
  LinearElementSchema,
  normalizePoints,
} from './index';

describe('linear elements', () => {
  it('arrow round-trips through schema and union', () => {
    const arrow = createArrow({
      x: 10,
      y: 20,
      points: [
        [0, 0],
        [100, 50],
      ],
    });
    expect(LinearElementSchema.parse(arrow)).toEqual(arrow);
    expect(ElementSchema.parse(arrow)).toEqual(arrow);
    expect(arrow.type).toBe('arrow');
    expect(arrow.endArrowhead).toBe('arrow');
    expect(arrow.startArrowhead).toBeNull();
  });

  it('line has no arrowheads by default', () => {
    const line = createLine({
      x: 0,
      y: 0,
      points: [
        [0, 0],
        [50, 0],
      ],
    });
    expect(line.type).toBe('line');
    expect(line.endArrowhead).toBeNull();
  });

  it('width/height derive from the point extents', () => {
    const arrow = createArrow({
      x: 0,
      y: 0,
      points: [
        [0, 0],
        [100, -50],
      ],
    });
    expect(arrow.width).toBe(100);
    expect(arrow.height).toBe(50);
  });

  it('normalizePoints shifts so points[0] is [0,0] and x/y absorb the offset', () => {
    const { x, y, points } = normalizePoints(10, 10, [
      [5, 5],
      [105, 55],
    ]);
    expect(points[0]).toEqual([0, 0]);
    expect(x).toBe(15);
    expect(y).toBe(15);
    expect(points[1]).toEqual([100, 50]);
  });

  it('bindings default to null and accept focus/gap', () => {
    const arrow = createArrow({
      x: 0,
      y: 0,
      points: [
        [0, 0],
        [10, 10],
      ],
    });
    expect(arrow.startBinding).toBeNull();
    const bound = {
      ...arrow,
      endBinding: { elementId: 'shape1', focus: 0.25, gap: 6 },
    };
    expect(LinearElementSchema.parse(bound).endBinding?.elementId).toBe('shape1');
  });
});
