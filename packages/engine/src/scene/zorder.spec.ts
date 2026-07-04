import { createRectangle } from '@whiteboard/schema';
import { describe, expect, it } from 'vitest';
import { Scene } from './Scene';
import { bringForward, bringToFront, sendBackward, sendToBack } from './zorder';

function sceneWith(n: number) {
  const scene = new Scene();
  const ids: string[] = [];
  for (let i = 0; i < n; i++) {
    const el = createRectangle({ x: i, y: 0, width: 10, height: 10, index: scene.nextIndex() });
    scene.add(el);
    ids.push(el.id);
  }
  return { scene, ids };
}

function order(scene: Scene): string[] {
  return scene.getVisibleElements().map((e) => e.id);
}

describe('z-order operations', () => {
  it('bringToFront moves an element to the top', () => {
    const { scene, ids } = sceneWith(3);
    const first = ids[0];
    if (!first) throw new Error('missing');
    bringToFront(scene, [first]);
    expect(order(scene)).toEqual([ids[1], ids[2], first]);
  });

  it('sendToBack moves an element to the bottom', () => {
    const { scene, ids } = sceneWith(3);
    const last = ids[2];
    if (!last) throw new Error('missing');
    sendToBack(scene, [last]);
    expect(order(scene)).toEqual([last, ids[0], ids[1]]);
  });

  it('bringForward swaps with the next element above', () => {
    const { scene, ids } = sceneWith(3);
    const first = ids[0];
    if (!first) throw new Error('missing');
    bringForward(scene, [first]);
    expect(order(scene)).toEqual([ids[1], first, ids[2]]);
  });

  it('sendBackward swaps with the next element below', () => {
    const { scene, ids } = sceneWith(3);
    const last = ids[2];
    if (!last) throw new Error('missing');
    sendBackward(scene, [last]);
    expect(order(scene)).toEqual([ids[0], last, ids[1]]);
  });

  it('bringForward at the top is a no-op', () => {
    const { scene, ids } = sceneWith(2);
    const top = ids[1];
    if (!top) throw new Error('missing');
    bringForward(scene, [top]);
    expect(order(scene)).toEqual(ids);
  });

  it('multi-selection keeps relative order when moved to front', () => {
    const { scene, ids } = sceneWith(4);
    const [a, b] = [ids[0], ids[2]];
    if (!a || !b) throw new Error('missing');
    bringToFront(scene, [a, b]);
    expect(order(scene)).toEqual([ids[1], ids[3], a, b]);
  });
});
