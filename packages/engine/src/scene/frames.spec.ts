import { createFrame, createRectangle } from '@whiteboard/schema';
import { describe, expect, it } from 'vitest';
import { elementsInFrame, updateFrameMembership } from './frames';
import { Scene } from './Scene';

function setup() {
  const scene = new Scene();
  const frame = createFrame({ x: 100, y: 100, width: 400, height: 300, name: 'Frame 1' });
  scene.add(frame);
  return { scene, frame };
}

describe('frame membership', () => {
  it('an element dropped inside a frame joins it', () => {
    const { scene, frame } = setup();
    const el = createRectangle({ x: 200, y: 200, width: 50, height: 50 });
    scene.add(el);
    updateFrameMembership(scene, el.id);
    expect(scene.get(el.id)?.frameId).toBe(frame.id);
  });

  it('an element moved out of the frame leaves it', () => {
    const { scene, frame } = setup();
    const el = createRectangle({ x: 200, y: 200, width: 50, height: 50 });
    scene.add(el);
    updateFrameMembership(scene, el.id);
    scene.mutate(el.id, { x: 900 });
    updateFrameMembership(scene, el.id);
    expect(scene.get(el.id)?.frameId).toBeNull();
    void frame;
  });

  it('membership is by center point, not full containment', () => {
    const { scene, frame } = setup();
    // Straddles the right edge (frame maxX 500) but center (490) is inside.
    const el = createRectangle({ x: 465, y: 200, width: 50, height: 50 });
    scene.add(el);
    updateFrameMembership(scene, el.id);
    expect(scene.get(el.id)?.frameId).toBe(frame.id);
  });

  it('frames never join other frames', () => {
    const { scene } = setup();
    const inner = createFrame({ x: 150, y: 150, width: 100, height: 100, name: 'Inner' });
    scene.add(inner);
    updateFrameMembership(scene, inner.id);
    expect(scene.get(inner.id)?.frameId).toBeNull();
  });

  it('elementsInFrame lists members', () => {
    const { scene, frame } = setup();
    const a = createRectangle({ x: 150, y: 150, width: 20, height: 20 });
    const b = createRectangle({ x: 900, y: 900, width: 20, height: 20 });
    scene.add(a);
    scene.add(b);
    updateFrameMembership(scene, a.id);
    updateFrameMembership(scene, b.id);
    const members = elementsInFrame(scene, frame.id).map((e) => e.id);
    expect(members).toContain(a.id);
    expect(members).not.toContain(b.id);
  });
});
