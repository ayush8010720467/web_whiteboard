import { describe, expect, it } from 'vitest';
import { strokeStamps } from './paintStroke';

const layer = { x: 100, y: 100, width: 400, height: 300 };

describe('strokeStamps', () => {
  it('converts scene points to layer-local stamps at size-based spacing', () => {
    const stamps = strokeStamps(
      [
        [200, 200],
        [280, 200],
      ],
      [0.5, 0.5],
      { size: 20, symmetry: 'none' },
      layer,
    );
    // Layer-local coords: scene 200 - layer.x 100 = 100.
    expect(stamps[0]?.point).toEqual([100, 100]);
    const last = stamps[stamps.length - 1];
    expect(last?.point[0]).toBeCloseTo(180);
    // Spacing = size * 0.35 = 7 → ~12 stamps over 80px.
    expect(stamps.length).toBeGreaterThan(8);
  });

  it('vertical symmetry mirrors stamps across the layer center line', () => {
    const stamps = strokeStamps(
      [
        [150, 200],
        [150, 220],
      ],
      [0.5, 0.5],
      { size: 10, symmetry: 'vertical' },
      layer,
    );
    // Every original stamp (local x 50) pairs with a mirror at width-50 = 350.
    const xs = new Set(stamps.map((s) => Math.round(s.point[0])));
    expect(xs.has(50)).toBe(true);
    expect(xs.has(350)).toBe(true);
    expect(stamps.length % 2).toBe(0);
  });

  it('horizontal symmetry mirrors across the horizontal center', () => {
    const stamps = strokeStamps(
      [
        [200, 150],
        [220, 150],
      ],
      [0.5, 0.5],
      { size: 10, symmetry: 'horizontal' },
      layer,
    );
    const ys = new Set(stamps.map((s) => Math.round(s.point[1])));
    expect(ys.has(50)).toBe(true);
    expect(ys.has(250)).toBe(true);
  });

  it('pressure carries through to stamps', () => {
    const stamps = strokeStamps(
      [
        [200, 200],
        [300, 200],
      ],
      [0.1, 0.9],
      { size: 30, symmetry: 'none' },
      layer,
    );
    const first = stamps[0];
    const last = stamps[stamps.length - 1];
    expect(first && last && last.pressure > first.pressure).toBe(true);
  });
});
