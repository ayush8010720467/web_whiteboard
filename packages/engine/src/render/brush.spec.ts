import { describe, expect, it } from 'vitest';
import type { Point } from '../geometry/math';
import { chalkScatter, mulberry32, stampPositions } from './brush';

describe('stampPositions', () => {
  it('resamples a straight line at fixed spacing', () => {
    const line: Point[] = [
      [0, 0],
      [100, 0],
    ];
    const stamps = stampPositions(line, 10);
    expect(stamps.length).toBe(11); // 0,10,...,100
    expect(stamps[0]?.point).toEqual([0, 0]);
    expect(stamps[10]?.point[0]).toBeCloseTo(100);
  });

  it('spacing follows the path through corners', () => {
    const corner: Point[] = [
      [0, 0],
      [10, 0],
      [10, 10],
    ];
    const stamps = stampPositions(corner, 5);
    // Total length 20 → 5 stamps at 0,5,10,15,20.
    expect(stamps.length).toBe(5);
    expect(stamps[3]?.point[1]).toBeCloseTo(5);
  });

  it('interpolates pressure between input points', () => {
    const stamps = stampPositions(
      [
        [0, 0],
        [100, 0],
      ],
      50,
      [0, 1],
    );
    expect(stamps[1]?.pressure).toBeCloseTo(0.5);
  });

  it('a single point yields one stamp', () => {
    expect(stampPositions([[5, 5]], 10)).toHaveLength(1);
  });
});

describe('deterministic scatter', () => {
  it('mulberry32 streams are reproducible', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('chalkScatter is identical for the same seed (stable redraws)', () => {
    const once = chalkScatter([10, 10], 12, 7, 99);
    const twice = chalkScatter([10, 10], 12, 7, 99);
    expect(once).toEqual(twice);
    expect(once).toHaveLength(7);
    // All dabs land within the brush radius.
    for (const dab of once) {
      expect(Math.hypot(dab.point[0] - 10, dab.point[1] - 10)).toBeLessThanOrEqual(12);
    }
  });
});
