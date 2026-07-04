import { createArrow, createRectangle } from '@whiteboard/schema';
import { describe, expect, it } from 'vitest';
import {
  bindArrowEnd,
  captureBinding,
  deriveBoundEndpoint,
  unbindArrowEnd,
  updateBoundArrows,
} from './binding';
import { Scene } from './Scene';

/** Absolute scene position of an arrow endpoint. */
function endpointScene(
  arrow: { x: number; y: number; points: [number, number][] },
  end: 'start' | 'end',
) {
  const p = end === 'start' ? arrow.points[0] : arrow.points[arrow.points.length - 1];
  if (!p) throw new Error('missing point');
  return [arrow.x + p[0], arrow.y + p[1]] as [number, number];
}

function setup() {
  const scene = new Scene();
  const shape = createRectangle({ x: 300, y: 100, width: 100, height: 100 });
  scene.add(shape);
  // Horizontal arrow approaching the shape's left edge, ending just short of it.
  const arrow = createArrow({
    x: 100,
    y: 150,
    points: [
      [0, 0],
      [190, 0],
    ],
  }); // ends at (290,150)
  scene.add(arrow);
  return { scene, shape, arrow };
}

describe('captureBinding', () => {
  it('captures gap as distance from endpoint to outline and centered focus ≈ 0', () => {
    const { shape } = setup();
    const binding = captureBinding(shape, [100, 150], [290, 150]);
    expect(binding.gap).toBeCloseTo(10, 1); // 300 - 290
    expect(Math.abs(binding.focus)).toBeLessThan(0.05);
  });

  it('off-center approach captures nonzero focus', () => {
    const { shape } = setup();
    const binding = captureBinding(shape, [100, 120], [290, 120]);
    expect(binding.focus).not.toBeCloseTo(0, 2);
  });
});

describe('deriveBoundEndpoint', () => {
  it('derives a point on the outline offset by gap toward the adjacent point', () => {
    const { shape } = setup();
    const binding = { elementId: shape.id, focus: 0, gap: 10 };
    const endpoint = deriveBoundEndpoint(shape, [100, 150], binding);
    expect(endpoint[0]).toBeCloseTo(290, 0);
    expect(endpoint[1]).toBeCloseTo(150, 0);
  });
});

describe('bind + updateBoundArrows', () => {
  it('bound arrow endpoint follows when the shape moves', () => {
    const { scene, shape, arrow } = setup();
    bindArrowEnd(scene, arrow.id, 'end', shape.id);

    // Reverse index recorded on the shape.
    expect(scene.get(shape.id)?.boundElements).toEqual([{ id: arrow.id, type: 'arrow' }]);

    scene.mutate(shape.id, { x: 400 });
    updateBoundArrows(scene, shape.id);

    const moved = scene.get(arrow.id);
    if (!moved || moved.type !== 'arrow') throw new Error('arrow missing');
    const end = endpointScene(moved, 'end');
    // Shape's left edge is now at x=400; endpoint = 400 - gap(≈10).
    expect(end[0]).toBeCloseTo(390, 0);
    expect(end[1]).toBeCloseTo(150, 0);
  });

  it('bound arrow endpoint follows when the shape resizes', () => {
    const { scene, shape, arrow } = setup();
    bindArrowEnd(scene, arrow.id, 'end', shape.id);
    scene.mutate(shape.id, { width: 200, x: 350 });
    updateBoundArrows(scene, shape.id);
    const updated = scene.get(arrow.id);
    if (!updated || updated.type !== 'arrow') throw new Error('arrow missing');
    const end = endpointScene(updated, 'end');
    expect(end[0]).toBeCloseTo(340, 0); // new left edge 350 - gap 10
  });

  it('unbind clears both sides', () => {
    const { scene, shape, arrow } = setup();
    bindArrowEnd(scene, arrow.id, 'end', shape.id);
    unbindArrowEnd(scene, arrow.id, 'end');
    const a = scene.get(arrow.id);
    if (!a || a.type !== 'arrow') throw new Error('arrow missing');
    expect(a.endBinding).toBeNull();
    expect(scene.get(shape.id)?.boundElements ?? []).toHaveLength(0);
  });

  it('deleting the shape unbinds referencing arrows', () => {
    const { scene, shape, arrow } = setup();
    bindArrowEnd(scene, arrow.id, 'end', shape.id);
    scene.mutate(shape.id, { isDeleted: true });
    updateBoundArrows(scene, shape.id);
    const a = scene.get(arrow.id);
    if (!a || a.type !== 'arrow') throw new Error('arrow missing');
    expect(a.endBinding).toBeNull();
  });

  it('both-ends-bound arrow stays attached at both shapes', () => {
    const scene = new Scene();
    const left = createRectangle({ x: 0, y: 100, width: 100, height: 100 });
    const right = createRectangle({ x: 300, y: 100, width: 100, height: 100 });
    scene.add(left);
    scene.add(right);
    const arrow = createArrow({
      x: 110,
      y: 150,
      points: [
        [0, 0],
        [180, 0],
      ],
    });
    scene.add(arrow);
    bindArrowEnd(scene, arrow.id, 'start', left.id);
    bindArrowEnd(scene, arrow.id, 'end', right.id);

    scene.mutate(left.id, { y: 200 });
    updateBoundArrows(scene, left.id);

    const updated = scene.get(arrow.id);
    if (!updated || updated.type !== 'arrow') throw new Error('arrow missing');
    const start = endpointScene(updated, 'start');
    const end = endpointScene(updated, 'end');
    // Start clings near the left shape (now y 200..300), end near right shape.
    expect(start[0]).toBeGreaterThan(90);
    expect(start[0]).toBeLessThan(120);
    expect(end[0]).toBeCloseTo(290, 0);
  });
});
