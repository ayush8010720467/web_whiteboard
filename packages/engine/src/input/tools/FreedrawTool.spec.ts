import { describe, expect, it } from 'vitest';
import { Scene } from '../../scene/Scene';
import { createToolContext } from '../testing';
import { applyStreamline, FreedrawTool } from './FreedrawTool';

function pointerEvent(scenePoint: [number, number], overrides = {}) {
  return {
    scenePoint,
    screenPoint: scenePoint,
    pressure: 0.5,
    buttons: 1,
    pointerType: 'pen' as const,
    shiftKey: false,
    altKey: false,
    ctrlOrMeta: false,
    ...overrides,
  };
}

describe('applyStreamline', () => {
  it('streamline 0 leaves the point unchanged', () => {
    expect(applyStreamline([0, 0], [10, 10], 0)).toEqual([10, 10]);
  });

  it('streamline pulls the new point toward the previous one', () => {
    const [x, y] = applyStreamline([0, 0], [10, 10], 0.5);
    expect(x).toBeCloseTo(5);
    expect(y).toBeCloseTo(5);
  });
});

describe('FreedrawTool — QuickShape gating', () => {
  it('does not snap when QuickShape is disabled in the context', async () => {
    const scene = new Scene();
    const ctx = { ...createToolContext(scene), isQuickShapeEnabled: () => false };
    const tool = new FreedrawTool();

    // Trace a near-perfect circle, then hold past the snap threshold.
    tool.onPointerDown(pointerEvent([60, 0]), ctx);
    for (let i = 1; i <= 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      tool.onPointerMove(pointerEvent([60 * Math.cos(a), 60 * Math.sin(a)]), ctx);
    }
    await new Promise((resolve) => setTimeout(resolve, 750));
    tool.onPointerUp(pointerEvent([60, 0]), ctx);

    const [el] = scene.getVisibleElements();
    expect(el?.type).toBe('freedraw'); // stays ink — no ellipse conversion
  });
});

describe('FreedrawTool — stroke fidelity (the "pencil feels wrong" regression)', () => {
  it('stores RAW points — a tight zigzag keeps its full amplitude', () => {
    const scene = new Scene();
    const ctx = createToolContext(scene);
    const tool = new FreedrawTool();

    tool.onPointerDown(pointerEvent([0, 0]), ctx);
    for (let i = 1; i <= 20; i++) {
      tool.onPointerMove(pointerEvent([i * 5, i % 2 ? 12 : -12]), ctx);
    }
    tool.onPointerUp(pointerEvent([100, -12]), ctx);

    const [el] = scene.getVisibleElements();
    if (!el || el.type !== 'freedraw') throw new Error('no freedraw element');
    // Input alternates between +12 and −12 → stored height must be the full 24,
    // not a smoothed-down fraction. Smoothing is a RENDER-time concern.
    expect(el.height).toBeCloseTo(24, 5);
  });

  it('the committed stroke ends exactly at the pointer-up position', () => {
    const scene = new Scene();
    const ctx = createToolContext(scene);
    const tool = new FreedrawTool();

    tool.onPointerDown(pointerEvent([10, 10]), ctx);
    tool.onPointerMove(pointerEvent([50, 40]), ctx);
    tool.onPointerMove(pointerEvent([90, 70]), ctx);
    tool.onPointerUp(pointerEvent([120, 90]), ctx);

    const [el] = scene.getVisibleElements();
    if (!el || el.type !== 'freedraw') throw new Error('no freedraw element');
    const last = el.points[el.points.length - 1];
    if (!last) throw new Error('no points');
    expect(el.x + last[0]).toBeCloseTo(120);
    expect(el.y + last[1]).toBeCloseTo(90);
  });
});

describe('FreedrawTool', () => {
  it('drag commits a freedraw element with recorded points and pressures', () => {
    const scene = new Scene();
    const ctx = createToolContext(scene);
    const tool = new FreedrawTool();

    tool.onPointerDown(pointerEvent([100, 100], { pressure: 0.3 }), ctx);
    tool.onPointerMove(pointerEvent([120, 110], { pressure: 0.6 }), ctx);
    tool.onPointerMove(pointerEvent([140, 130], { pressure: 0.8 }), ctx);
    tool.onPointerUp(pointerEvent([140, 130]), ctx);

    const [el] = scene.getVisibleElements();
    if (!el || el.type !== 'freedraw') throw new Error('no freedraw element');
    expect(el.points.length).toBeGreaterThanOrEqual(3);
    expect(el.points[0]).toEqual([0, 0]);
    expect(el.pressures.length).toBe(el.points.length);
    expect(el.simulatePressure).toBe(false); // pen provides real pressure
  });

  it('mouse input sets simulatePressure', () => {
    const scene = new Scene();
    const ctx = createToolContext(scene);
    const tool = new FreedrawTool();
    tool.onPointerDown(pointerEvent([0, 0], { pointerType: 'mouse' }), ctx);
    tool.onPointerMove(pointerEvent([30, 30], { pointerType: 'mouse' }), ctx);
    tool.onPointerUp(pointerEvent([30, 30], { pointerType: 'mouse' }), ctx);
    const [el] = scene.getVisibleElements();
    if (!el || el.type !== 'freedraw') throw new Error('no freedraw element');
    expect(el.simulatePressure).toBe(true);
  });

  it('a stationary click commits nothing', () => {
    const scene = new Scene();
    const ctx = createToolContext(scene);
    const tool = new FreedrawTool();
    tool.onPointerDown(pointerEvent([5, 5]), ctx);
    tool.onPointerUp(pointerEvent([5, 5]), ctx);
    expect(scene.getVisibleElements()).toHaveLength(0);
  });

  it('cancel discards the stroke', () => {
    const scene = new Scene();
    const ctx = createToolContext(scene);
    const tool = new FreedrawTool();
    tool.onPointerDown(pointerEvent([0, 0]), ctx);
    tool.onPointerMove(pointerEvent([50, 50]), ctx);
    tool.onCancel(ctx);
    tool.onPointerUp(pointerEvent([50, 50]), ctx);
    expect(scene.getVisibleElements()).toHaveLength(0);
  });
});
