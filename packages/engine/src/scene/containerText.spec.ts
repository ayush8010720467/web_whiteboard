import { createRectangle, createText } from '@whiteboard/schema';
import { describe, expect, it } from 'vitest';
import { createTextMeasurer } from '../text/measure';
import { layoutContainerText } from './containerText';
import { Scene } from './Scene';

const stubMeasurer = createTextMeasurer(() => ({ measure: (line: string) => line.length * 10 }));

function setup(text: string, containerWidth = 120, containerHeight = 100) {
  const scene = new Scene();
  const container = createRectangle({
    x: 100,
    y: 100,
    width: containerWidth,
    height: containerHeight,
  });
  scene.add(container);
  const textEl = createText({ x: 0, y: 0, text, containerId: container.id });
  scene.add(textEl);
  scene.mutate(container.id, { boundElements: [{ id: textEl.id, type: 'text' }] });
  return { scene, container, textEl };
}

describe('layoutContainerText', () => {
  it('wraps text to the container width minus padding', () => {
    const { scene, container, textEl } = setup('hello world again');
    layoutContainerText(scene, container.id, stubMeasurer);
    const laidOut = scene.get(textEl.id);
    if (!laidOut || laidOut.type !== 'text') throw new Error('text missing');
    // Container 120 wide, padding 10 each side → wrap at 100 → 'hello' 'world' 'again'.
    expect(laidOut.text).toBe('hello\nworld\nagain');
  });

  it('centers the text block horizontally and vertically', () => {
    const { scene, container, textEl } = setup('hi'); // one line, 20px wide
    layoutContainerText(scene, container.id, stubMeasurer);
    const laidOut = scene.get(textEl.id);
    if (!laidOut || laidOut.type !== 'text') throw new Error('text missing');
    expect(laidOut.x + laidOut.width / 2).toBeCloseTo(100 + 120 / 2);
    expect(laidOut.y + laidOut.height / 2).toBeCloseTo(100 + 100 / 2);
  });

  it('re-layout after container resize re-wraps', () => {
    const { scene, container, textEl } = setup('hello world again', 240);
    layoutContainerText(scene, container.id, stubMeasurer);
    let laidOut = scene.get(textEl.id);
    if (!laidOut || laidOut.type !== 'text') throw new Error('text missing');
    expect(laidOut.text).toBe('hello world again'); // fits at 220 wrap width

    scene.mutate(container.id, { width: 120 });
    layoutContainerText(scene, container.id, stubMeasurer);
    laidOut = scene.get(textEl.id);
    if (!laidOut || laidOut.type !== 'text') throw new Error('text missing');
    expect(laidOut.text).toBe('hello\nworld\nagain');
  });

  it('grows the container when text exceeds its height', () => {
    const { scene, container } = setup('one two three four five six seven', 120, 40);
    layoutContainerText(scene, container.id, stubMeasurer);
    const grown = scene.get(container.id);
    if (!grown) throw new Error('container missing');
    // 7 wrapped lines × 25px + padding > 40 → container must grow.
    expect(grown.height).toBeGreaterThan(40);
  });

  it('deleting the container tombstones its bound text', () => {
    const { scene, container, textEl } = setup('hi');
    scene.mutate(container.id, { isDeleted: true });
    layoutContainerText(scene, container.id, stubMeasurer);
    expect(scene.get(textEl.id)?.isDeleted).toBe(true);
  });
});
