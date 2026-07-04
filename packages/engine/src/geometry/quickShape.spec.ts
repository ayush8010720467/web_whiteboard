import { describe, expect, it } from 'vitest';
import type { Point } from './math';
import { fitShapeToStroke } from './quickShape';

function circlePoints(cx: number, cy: number, r: number, n = 64): Point[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as Point;
  });
}

function rectPoints(x: number, y: number, w: number, h: number, perSide = 16): Point[] {
  const points: Point[] = [];
  for (let i = 0; i <= perSide; i++) points.push([x + (w * i) / perSide, y]);
  for (let i = 0; i <= perSide; i++) points.push([x + w, y + (h * i) / perSide]);
  for (let i = 0; i <= perSide; i++) points.push([x + w - (w * i) / perSide, y + h]);
  for (let i = 0; i <= perSide; i++) points.push([x, y + h - (h * i) / perSide]);
  return points;
}

function jitter(points: Point[], amount: number): Point[] {
  // Deterministic pseudo-jitter.
  return points.map(([x, y], i) => [
    x + Math.sin(i * 7.13) * amount,
    y + Math.cos(i * 3.77) * amount,
  ]);
}

describe('fitShapeToStroke', () => {
  it('recognizes a nearly straight stroke as a line', () => {
    const points: Point[] = Array.from({ length: 20 }, (_, i) => [i * 10, i * 5 + Math.sin(i) * 2]);
    const fit = fitShapeToStroke(points);
    expect(fit?.kind).toBe('line');
  });

  it('recognizes a wobbly closed circle as an ellipse', () => {
    const fit = fitShapeToStroke(jitter(circlePoints(100, 100, 60), 3));
    expect(fit?.kind).toBe('ellipse');
    if (fit?.kind !== 'ellipse') return;
    expect(fit.x).toBeCloseTo(40, -1);
    expect(fit.width).toBeCloseTo(120, -1);
  });

  it('recognizes a wobbly closed rectangle as a rectangle', () => {
    const fit = fitShapeToStroke(jitter(rectPoints(50, 50, 120, 80), 2));
    expect(fit?.kind).toBe('rectangle');
  });

  it('returns null for a scribble', () => {
    const scribble: Point[] = Array.from({ length: 40 }, (_, i) => [
      Math.sin(i * 2.3) * 50 + i * 3,
      Math.cos(i * 1.7) * 40,
    ]);
    expect(fitShapeToStroke(scribble)).toBeNull();
  });

  it('returns null for too few points', () => {
    expect(
      fitShapeToStroke([
        [0, 0],
        [1, 1],
      ]),
    ).toBeNull();
  });
});
