import { describe, expect, it } from 'vitest';
import { clamp, distance, rotatePoint } from './math';

describe('rotatePoint', () => {
  it('rotates 90° counter-clockwise about the origin', () => {
    const [x, y] = rotatePoint([1, 0], [0, 0], Math.PI / 2);
    expect(x).toBeCloseTo(0);
    expect(y).toBeCloseTo(1);
  });

  it('rotates about an arbitrary center', () => {
    const [x, y] = rotatePoint([2, 1], [1, 1], Math.PI);
    expect(x).toBeCloseTo(0);
    expect(y).toBeCloseTo(1);
  });

  it('is a no-op for angle 0', () => {
    expect(rotatePoint([3.5, -2], [10, 10], 0)).toEqual([3.5, -2]);
  });

  it('round-trips: rotating by a then -a restores the point', () => {
    const p: [number, number] = [7, -3];
    const back = rotatePoint(rotatePoint(p, [2, 2], 0.7), [2, 2], -0.7);
    expect(back[0]).toBeCloseTo(p[0]);
    expect(back[1]).toBeCloseTo(p[1]);
  });
});

describe('clamp', () => {
  it('clamps below, inside and above the range', () => {
    expect(clamp(-1, 0, 10)).toBe(0);
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(11, 0, 10)).toBe(10);
  });
});

describe('distance', () => {
  it('computes euclidean distance', () => {
    expect(distance([0, 0], [3, 4])).toBe(5);
  });
});
