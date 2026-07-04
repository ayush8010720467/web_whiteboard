import { createDiamond, createEllipse, createRectangle } from '@whiteboard/schema';
import { describe, expect, it } from 'vitest';
import { Scene } from '../scene/Scene';
import { hitTest, hitTestScene } from './hitTest';

describe('hitTest — rectangle', () => {
  const el = createRectangle({ x: 0, y: 0, width: 100, height: 60 });

  it('hits the outline within tolerance', () => {
    expect(hitTest(el, [0, 30], 5)).toBe(true); // left edge
    expect(hitTest(el, [-4, 30], 5)).toBe(true); // just outside, within tolerance
    expect(hitTest(el, [-8, 30], 5)).toBe(false);
  });

  it('hollow rectangle interior is click-through', () => {
    expect(hitTest(el, [50, 30], 5)).toBe(false);
  });

  it('filled rectangle interior hits', () => {
    const filled = { ...el, backgroundColor: '#ffc9c9', fillStyle: 'solid' as const };
    expect(hitTest(filled, [50, 30], 5)).toBe(true);
  });

  it('rotated rectangle hits along its rotated outline', () => {
    const rotated = { ...el, angle: Math.PI / 2 }; // 100x60 about center (50,30)
    // After 90° rotation the outline passes through (50±30, 30±50)-ish space:
    expect(hitTest(rotated, [20, 30], 5)).toBe(true); // rotated left edge midpoint
    expect(hitTest(rotated, [0, 30], 5)).toBe(false); // old edge position no longer hits
  });
});

describe('hitTest — ellipse and diamond', () => {
  it('ellipse outline hits, hollow interior does not', () => {
    const el = createEllipse({ x: 0, y: 0, width: 100, height: 60 });
    expect(hitTest(el, [100, 30], 5)).toBe(true); // rightmost point
    expect(hitTest(el, [50, 0], 5)).toBe(true); // topmost point
    expect(hitTest(el, [50, 30], 5)).toBe(false); // center
    expect(hitTest(el, [8, 6], 5)).toBe(false); // inside bbox corner, outside ellipse
  });

  it('diamond outline hits, bbox corner does not', () => {
    const el = createDiamond({ x: 0, y: 0, width: 100, height: 60 });
    expect(hitTest(el, [50, 0], 5)).toBe(true); // top vertex
    expect(hitTest(el, [25, 15], 5)).toBe(true); // on the NW edge
    expect(hitTest(el, [2, 2], 5)).toBe(false); // bbox corner is outside the diamond
  });
});

describe('hitTestScene — z-order and tombstones', () => {
  it('returns the topmost hit by fractional index', () => {
    const scene = new Scene();
    const bottom = createRectangle({ x: 0, y: 0, width: 100, height: 100, index: 'a1' });
    const top = {
      ...createRectangle({ x: 0, y: 0, width: 100, height: 100, index: 'a2' }),
      backgroundColor: '#a5d8ff',
      fillStyle: 'solid' as const,
    };
    scene.add(bottom);
    scene.add(top);
    expect(hitTestScene(scene, [50, 50], 5)?.id).toBe(top.id);
  });

  it('skips locked and deleted elements', () => {
    const scene = new Scene();
    const el = createRectangle({ x: 0, y: 0, width: 100, height: 100 });
    scene.add(el);
    scene.mutate(el.id, { locked: true });
    expect(hitTestScene(scene, [0, 50], 5)).toBeNull();
    scene.mutate(el.id, { locked: false, isDeleted: true });
    expect(hitTestScene(scene, [0, 50], 5)).toBeNull();
  });

  it('misses empty space', () => {
    const scene = new Scene();
    scene.add(createRectangle({ x: 0, y: 0, width: 10, height: 10 }));
    expect(hitTestScene(scene, [500, 500], 5)).toBeNull();
  });
});
