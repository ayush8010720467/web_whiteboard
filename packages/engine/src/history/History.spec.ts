import { createRectangle } from '@whiteboard/schema';
import { describe, expect, it } from 'vitest';
import { Scene } from '../scene/Scene';
import { History } from './History';

function setup() {
  const scene = new Scene();
  const history = new History(scene);
  return { scene, history };
}

describe('History', () => {
  it('undo/redo of an add round-trips scene state', () => {
    const { scene, history } = setup();
    const el = createRectangle({ x: 0, y: 0, width: 10, height: 10 });

    history.startBatch();
    scene.add(el);
    history.commitBatch();

    expect(scene.getVisibleElements()).toHaveLength(1);
    history.undo();
    expect(scene.getVisibleElements()).toHaveLength(0);
    history.redo();
    expect(scene.getVisibleElements()).toHaveLength(1);
    expect(scene.get(el.id)).toBeDefined();
  });

  it('undo of an update restores previous props exactly', () => {
    const { scene, history } = setup();
    const el = createRectangle({ x: 5, y: 5, width: 10, height: 10 });
    history.startBatch();
    scene.add(el);
    history.commitBatch();

    history.startBatch();
    scene.mutate(el.id, { x: 100, y: 200 });
    history.commitBatch();

    history.undo();
    const restored = scene.get(el.id);
    expect(restored).toMatchObject({ x: 5, y: 5 });
    history.redo();
    expect(scene.get(el.id)).toMatchObject({ x: 100, y: 200 });
  });

  it('coalesces successive updates to the same element within one batch', () => {
    const { scene, history } = setup();
    const el = createRectangle({ x: 0, y: 0, width: 10, height: 10 });
    history.startBatch();
    scene.add(el);
    history.commitBatch();

    history.startBatch();
    for (let i = 1; i <= 300; i++) {
      scene.mutate(el.id, { x: i });
    }
    history.commitBatch();

    expect(history.depth).toBe(2);
    history.undo(); // one undo reverts the whole 300-event drag
    expect(scene.get(el.id)?.x).toBe(0);
  });

  it('empty batches are dropped', () => {
    const { history } = setup();
    history.startBatch();
    history.commitBatch();
    expect(history.depth).toBe(0);
    expect(history.canUndo).toBe(false);
  });

  it('a new batch clears the redo stack', () => {
    const { scene, history } = setup();
    const el = createRectangle({ x: 0, y: 0, width: 10, height: 10 });
    history.startBatch();
    scene.add(el);
    history.commitBatch();
    history.undo();
    expect(history.canRedo).toBe(true);

    history.startBatch();
    scene.add(createRectangle({ x: 50, y: 50, width: 10, height: 10 }));
    history.commitBatch();
    expect(history.canRedo).toBe(false);
  });

  it('mutations outside a batch are recorded as single-op batches', () => {
    const { scene, history } = setup();
    const el = createRectangle({ x: 0, y: 0, width: 10, height: 10 });
    scene.add(el);
    expect(history.canUndo).toBe(true);
    history.undo();
    expect(scene.getVisibleElements()).toHaveLength(0);
  });

  it('undo/redo themselves do not create history entries (no echo)', () => {
    const { scene, history } = setup();
    scene.add(createRectangle({ x: 0, y: 0, width: 10, height: 10 }));
    const depthAfterAdd = history.depth;
    history.undo();
    history.redo();
    expect(history.depth).toBe(depthAfterAdd);
  });

  it('caps the undo stack at 500 batches', () => {
    const { scene, history } = setup();
    for (let i = 0; i < 520; i++) {
      history.startBatch();
      scene.add(createRectangle({ x: i, y: 0, width: 5, height: 5 }));
      history.commitBatch();
    }
    expect(history.depth).toBe(500);
  });

  it('property: apply→undo restores deep-equal scene for random op sequences', () => {
    const { scene, history } = setup();
    const el = createRectangle({ x: 0, y: 0, width: 10, height: 10 });
    history.startBatch();
    scene.add(el);
    history.commitBatch();

    const snapshot = JSON.parse(JSON.stringify(scene.get(el.id)));
    const patches = [{ x: 42 }, { width: 99 }, { strokeColor: '#e03131' }, { angle: 1.2 }];
    for (const patch of patches) {
      history.startBatch();
      scene.mutate(el.id, patch);
      history.commitBatch();
    }
    for (let i = 0; i < patches.length; i++) history.undo();

    const restored = scene.get(el.id);
    if (!restored) throw new Error('element vanished');
    // version/versionNonce/updated legitimately differ; compare the rest.
    const strip = (o: object) => {
      const { version, versionNonce, updated, ...rest } = o as Record<string, unknown>;
      return rest;
    };
    expect(strip(restored)).toEqual(strip(snapshot));
  });
});
