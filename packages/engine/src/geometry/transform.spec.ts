import { createRectangle } from '@whiteboard/schema';
import { describe, expect, it } from 'vitest';
import { rotatePoint } from './math';
import { type Handle, resizeElement, rotateElement } from './transform';

function rect(x: number, y: number, w: number, h: number, angle = 0) {
  return { ...createRectangle({ x, y, width: w, height: h }), angle };
}

/** Scene position of a bbox corner accounting for element rotation. */
function cornerScenePos(
  el: { x: number; y: number; width: number; height: number; angle: number },
  corner: 'nw' | 'ne' | 'sw' | 'se',
): [number, number] {
  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  const px = corner.includes('w') ? el.x : el.x + el.width;
  const py = corner.includes('n') ? el.y : el.y + el.height;
  return rotatePoint([px, py], [cx, cy], el.angle);
}

describe('resizeElement (unrotated)', () => {
  it('dragging SE handle grows width/height, NW corner stays fixed', () => {
    const el = rect(10, 10, 100, 50);
    const patch = resizeElement(el, 'se', [160, 110]);
    const next = { ...el, ...patch };
    expect(next).toMatchObject({ x: 10, y: 10, width: 150, height: 100 });
  });

  it('dragging NW handle moves origin, SE corner stays fixed', () => {
    const el = rect(10, 10, 100, 50);
    const patch = resizeElement(el, 'nw', [0, 0]);
    const next = { ...el, ...patch };
    expect(next).toMatchObject({ x: 0, y: 0, width: 110, height: 60 });
  });

  it('edge handles resize one axis only', () => {
    const el = rect(0, 0, 100, 50);
    const patch = resizeElement(el, 'e', [130, 999]);
    const next = { ...el, ...patch };
    expect(next).toMatchObject({ x: 0, y: 0, width: 130, height: 50 });
  });

  it('dragging past the opposite edge flips without negative dimensions', () => {
    const el = rect(0, 0, 100, 50);
    const patch = resizeElement(el, 'se', [-40, 30]);
    const next = { ...el, ...patch };
    expect(next.width).toBeGreaterThan(0);
    expect(next.x).toBe(-40);
    expect(next.width).toBe(40);
  });

  it('shift locks aspect ratio', () => {
    const el = rect(0, 0, 100, 50);
    const patch = resizeElement(el, 'se', [200, 999], { lockAspect: true });
    const next = { ...el, ...patch };
    expect(next.width / next.height).toBeCloseTo(2);
  });

  it('alt resizes about the center', () => {
    const el = rect(0, 0, 100, 50);
    const patch = resizeElement(el, 'se', [120, 60], { aboutCenter: true });
    const next = { ...el, ...patch };
    // Center stays at (50, 25)
    expect(next.x + next.width / 2).toBeCloseTo(50);
    expect(next.y + next.height / 2).toBeCloseTo(25);
    expect(next.width).toBeCloseTo(140);
  });
});

describe('resizeElement (rotated 45°)', () => {
  it('keeps the opposite corner fixed in scene space', () => {
    const el = rect(100, 100, 80, 60, Math.PI / 4);
    const fixedBefore = cornerScenePos(el, 'nw');
    // Drag SE handle outward: pointer given in scene coords, derived from
    // the current SE corner pushed 20px along the rotated x-axis.
    const seBefore = cornerScenePos(el, 'se');
    const dir = Math.PI / 4;
    const pointer: [number, number] = [
      seBefore[0] + 20 * Math.cos(dir),
      seBefore[1] + 20 * Math.sin(dir),
    ];
    const patch = resizeElement(el, 'se', pointer);
    const next = { ...el, ...patch };
    const fixedAfter = cornerScenePos(next, 'nw');
    expect(fixedAfter[0]).toBeCloseTo(fixedBefore[0], 6);
    expect(fixedAfter[1]).toBeCloseTo(fixedBefore[1], 6);
    expect(next.width).toBeCloseTo(100, 6);
    expect(next.height).toBeCloseTo(60, 6);
  });
});

describe('rotateElement', () => {
  it('computes angle from pointer relative to center', () => {
    const el = rect(0, 0, 100, 100); // center (50,50)
    // Grab at top-center (50,0) and drag to right-center (100,50) → +90°.
    const patch = rotateElement(el, [50, 0], [100, 50], 0, false);
    expect(patch.angle).toBeCloseTo(Math.PI / 2);
  });

  it('shift snaps to 15° increments', () => {
    const el = rect(0, 0, 100, 100);
    const patch = rotateElement(el, [50, 0], [98, 3], 0, true);
    const deg = ((patch.angle ?? 0) * 180) / Math.PI;
    expect(Math.abs(deg % 15)).toBeCloseTo(0, 5);
  });
});
