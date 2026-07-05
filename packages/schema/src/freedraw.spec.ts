import { describe, expect, it } from 'vitest';
import { createFreedraw, ElementSchema, FreedrawElementSchema } from './index';

describe('freedraw elements', () => {
  it('round-trips through schema and union', () => {
    const el = createFreedraw({
      x: 10,
      y: 10,
      points: [
        [0, 0],
        [5, 5],
        [10, 3],
      ],
      pressures: [0.5, 0.6, 0.4],
      simulatePressure: false,
    });
    expect(FreedrawElementSchema.parse(el)).toEqual(el);
    expect(ElementSchema.parse(el)).toEqual(el);
  });

  it('derives width/height from point extents', () => {
    const el = createFreedraw({
      x: 0,
      y: 0,
      points: [
        [0, 0],
        [40, -20],
        [10, 30],
      ],
    });
    expect(el.width).toBe(40);
    expect(el.height).toBe(50);
  });

  it('defaults: simulated pressure (mouse), streamline 0.5', () => {
    const el = createFreedraw({ x: 0, y: 0, points: [[0, 0]] });
    expect(el.simulatePressure).toBe(true);
    expect(el.streamline).toBeCloseTo(0.5);
    expect(el.pressures).toEqual([]);
  });
});

describe('brush types (painting)', () => {
  it('defaults to ink and accepts painting brushes', () => {
    const ink = createFreedraw({ x: 0, y: 0, points: [[0, 0]] });
    expect(ink.brush).toBe('ink');
    const air = createFreedraw({ x: 0, y: 0, points: [[0, 0]], brush: 'airbrush' });
    expect(air.brush).toBe('airbrush');
    expect(FreedrawElementSchema.parse(air)).toEqual(air);
  });

  it('documents saved before brushes existed still parse (default injected)', () => {
    const el = createFreedraw({ x: 0, y: 0, points: [[0, 0]] });
    const { brush, ...legacy } = el;
    const parsed = FreedrawElementSchema.parse(legacy);
    expect(parsed.brush).toBe('ink');
  });
});
