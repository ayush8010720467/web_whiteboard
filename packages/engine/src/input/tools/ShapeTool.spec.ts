import { describe, expect, it } from 'vitest';
import { Scene } from '../../scene/Scene';
import { createToolContext } from '../testing';
import { ShapeTool } from './ShapeTool';

function pointerEvent(scenePoint: [number, number], overrides = {}) {
  return {
    scenePoint,
    screenPoint: scenePoint,
    pressure: 0.5,
    buttons: 1,
    pointerType: 'mouse' as const,
    shiftKey: false,
    altKey: false,
    ctrlOrMeta: false,
    ...overrides,
  };
}

describe('ShapeTool (rectangle)', () => {
  it('drag creates a rectangle with the dragged bounds', () => {
    const scene = new Scene();
    const ctx = createToolContext(scene);
    const tool = new ShapeTool('rectangle');

    tool.onPointerDown(pointerEvent([10, 20]), ctx);
    tool.onPointerMove(pointerEvent([110, 80]), ctx);
    tool.onPointerUp(pointerEvent([110, 80]), ctx);

    const elements = scene.getVisibleElements();
    expect(elements).toHaveLength(1);
    const el = elements[0];
    expect(el).toMatchObject({ type: 'rectangle', x: 10, y: 20, width: 100, height: 60 });
  });

  it('normalizes a backwards drag (up-left) to positive width/height', () => {
    const scene = new Scene();
    const ctx = createToolContext(scene);
    const tool = new ShapeTool('rectangle');

    tool.onPointerDown(pointerEvent([100, 100]), ctx);
    tool.onPointerUp(pointerEvent([40, 60]), ctx);

    const el = scene.getVisibleElements()[0];
    expect(el).toMatchObject({ x: 40, y: 60, width: 60, height: 40 });
  });

  it('shift-drag constrains to a square', () => {
    const scene = new Scene();
    const ctx = createToolContext(scene);
    const tool = new ShapeTool('rectangle');

    tool.onPointerDown(pointerEvent([0, 0]), ctx);
    tool.onPointerUp(pointerEvent([100, 40], { shiftKey: true }), ctx);

    const el = scene.getVisibleElements()[0];
    if (!el) throw new Error('no element created');
    expect(el.width).toBe(el.height);
  });

  it('a sub-threshold click creates nothing', () => {
    const scene = new Scene();
    const ctx = createToolContext(scene);
    const tool = new ShapeTool('rectangle');

    tool.onPointerDown(pointerEvent([10, 10]), ctx);
    tool.onPointerUp(pointerEvent([11, 11]), ctx);

    expect(scene.getVisibleElements()).toHaveLength(0);
  });

  it('cancel (Escape) discards the in-progress shape', () => {
    const scene = new Scene();
    const ctx = createToolContext(scene);
    const tool = new ShapeTool('rectangle');

    tool.onPointerDown(pointerEvent([0, 0]), ctx);
    tool.onPointerMove(pointerEvent([50, 50]), ctx);
    tool.onCancel(ctx);
    tool.onPointerUp(pointerEvent([50, 50]), ctx);

    expect(scene.getVisibleElements()).toHaveLength(0);
  });

  it('new shapes inherit sticky styles from the tool context', () => {
    const scene = new Scene();
    const ctx = createToolContext(scene);
    ctx.stickyStyles.strokeColor = '#e03131';
    const tool = new ShapeTool('rectangle');

    tool.onPointerDown(pointerEvent([0, 0]), ctx);
    tool.onPointerUp(pointerEvent([50, 50]), ctx);

    expect(scene.getVisibleElements()[0]?.strokeColor).toBe('#e03131');
  });
});
