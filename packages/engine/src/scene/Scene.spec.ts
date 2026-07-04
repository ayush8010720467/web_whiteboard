import { createRectangle } from '@whiteboard/schema';
import { describe, expect, it } from 'vitest';
import { Scene } from './Scene';

describe('Scene', () => {
  it('adds and retrieves elements', () => {
    const scene = new Scene();
    const rect = createRectangle({ x: 0, y: 0, width: 10, height: 10 });
    scene.add(rect);
    expect(scene.get(rect.id)).toEqual(rect);
    expect(scene.getVisibleElements()).toHaveLength(1);
  });

  it('mutate() bumps version, versionNonce and updated', () => {
    const scene = new Scene();
    const rect = createRectangle({ x: 0, y: 0, width: 10, height: 10 });
    scene.add(rect);
    const before = scene.get(rect.id);
    if (!before) throw new Error('missing element');

    scene.mutate(rect.id, { x: 42 });
    const after = scene.get(rect.id);
    if (!after) throw new Error('missing element');

    expect(after.x).toBe(42);
    expect(after.version).toBe(before.version + 1);
    expect(after.versionNonce).not.toBe(before.versionNonce);
    expect(after).not.toBe(before); // immutable snapshot, not in-place edit
  });

  it('mutate() notifies change subscribers', () => {
    const scene = new Scene();
    const rect = createRectangle({ x: 0, y: 0, width: 10, height: 10 });
    scene.add(rect);
    let notified = 0;
    scene.onChange(() => {
      notified += 1;
    });
    scene.mutate(rect.id, { x: 1 });
    expect(notified).toBe(1);
  });

  it('tombstoned elements are hidden from getVisibleElements but still stored', () => {
    const scene = new Scene();
    const rect = createRectangle({ x: 0, y: 0, width: 10, height: 10 });
    scene.add(rect);
    scene.mutate(rect.id, { isDeleted: true });
    expect(scene.getVisibleElements()).toHaveLength(0);
    expect(scene.get(rect.id)?.isDeleted).toBe(true);
  });

  it('nextIndex always sorts after every existing element', () => {
    const scene = new Scene();
    const a = createRectangle({ x: 0, y: 0, width: 1, height: 1, index: scene.nextIndex() });
    scene.add(a);
    const b = createRectangle({ x: 0, y: 0, width: 1, height: 1, index: scene.nextIndex() });
    scene.add(b);
    const c = createRectangle({ x: 0, y: 0, width: 1, height: 1, index: scene.nextIndex() });
    scene.add(c);
    expect(a.index < b.index).toBe(true);
    expect(b.index < c.index).toBe(true);
    expect(scene.getVisibleElements().map((e) => e.id)).toEqual([a.id, b.id, c.id]);
  });

  it('getVisibleElements returns elements sorted by fractional index', () => {
    const scene = new Scene();
    const a = createRectangle({ x: 0, y: 0, width: 1, height: 1, index: 'a2' });
    const b = createRectangle({ x: 0, y: 0, width: 1, height: 1, index: 'a1' });
    scene.add(a);
    scene.add(b);
    expect(scene.getVisibleElements().map((e) => e.id)).toEqual([b.id, a.id]);
  });
});
