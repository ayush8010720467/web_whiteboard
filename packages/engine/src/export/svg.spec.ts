import { createFreedraw } from '@whiteboard/schema';
import { describe, expect, it } from 'vitest';
import { exportToSvg } from './svg';

function circlePoints(r: number, n = 24): [number, number][] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [r + r * Math.cos(a), r + r * Math.sin(a)] as [number, number];
  });
}

describe('freedraw fill (painting support)', () => {
  it('a closed stroke with a background color exports a filled interior', () => {
    const el = createFreedraw({
      x: 0,
      y: 0,
      points: circlePoints(50),
      styles: { strokeColor: '#1e1e1e', backgroundColor: '#2f9e44' },
    });
    const svg = exportToSvg([el], new Map());
    expect(svg).not.toBeNull();
    // Interior fill in the background color, beneath the ink outline.
    expect(svg).toContain('fill="#2f9e44"');
    expect(svg).toContain('fill="#1e1e1e"');
    const fillIndex = svg?.indexOf('#2f9e44') ?? -1;
    const inkIndex = svg?.indexOf('#1e1e1e') ?? -1;
    expect(fillIndex).toBeLessThan(inkIndex); // fill painted first (underneath)
  });

  it('transparent background keeps strokes hollow', () => {
    const el = createFreedraw({ x: 0, y: 0, points: circlePoints(50) });
    const svg = exportToSvg([el], new Map());
    const fills = (svg?.match(/fill="/g) ?? []).length;
    expect(fills).toBe(1); // only the ink outline itself
  });
});
