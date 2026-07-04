import { createRectangle } from '@whiteboard/schema';
import { describe, expect, it } from 'vitest';
import { Scene } from '../scene/Scene';
import { decodeClipboard, encodeClipboard, PASTE_OFFSET } from './clipboard';

describe('clipboard codec', () => {
  it('encode → decode clones elements with fresh ids and a paste offset', () => {
    const scene = new Scene();
    const el = createRectangle({ x: 10, y: 20, width: 30, height: 40 });
    scene.add(el);

    const payload = encodeClipboard([el], new Map());
    const decoded = decodeClipboard(payload);
    expect(decoded).not.toBeNull();
    if (!decoded) return;

    expect(decoded.elements).toHaveLength(1);
    const clone = decoded.elements[0];
    if (!clone) throw new Error('no clone');
    expect(clone.id).not.toBe(el.id);
    expect(clone.x).toBe(el.x + PASTE_OFFSET);
    expect(clone.y).toBe(el.y + PASTE_OFFSET);
    expect(clone.width).toBe(el.width);
  });

  it('grouped elements keep shared (but remapped) group ids', () => {
    const a = { ...createRectangle({ x: 0, y: 0, width: 5, height: 5 }), groupIds: ['g1'] };
    const b = { ...createRectangle({ x: 10, y: 0, width: 5, height: 5 }), groupIds: ['g1'] };
    const decoded = decodeClipboard(encodeClipboard([a, b], new Map()));
    if (!decoded) throw new Error('decode failed');
    const [ca, cb] = decoded.elements;
    if (!ca || !cb) throw new Error('missing clones');
    expect(ca.groupIds[0]).toBe(cb.groupIds[0]);
    expect(ca.groupIds[0]).not.toBe('g1');
  });

  it('arrow bindings to elements outside the copied set are dropped', () => {
    const scene = new Scene();
    const shape = createRectangle({ x: 100, y: 0, width: 50, height: 50 });
    scene.add(shape);
    const arrow = {
      ...createRectangle({ x: 0, y: 0, width: 50, height: 1 }),
      type: 'arrow' as const,
      points: [
        [0, 0],
        [50, 0],
      ] as [number, number][],
      startArrowhead: null,
      endArrowhead: 'arrow' as const,
      startBinding: null,
      endBinding: { elementId: shape.id, focus: 0, gap: 5 },
    };
    // biome-ignore lint/suspicious/noExplicitAny: constructed literal matches LinearElement
    const decoded = decodeClipboard(encodeClipboard([arrow as any], new Map()));
    if (!decoded) throw new Error('decode failed');
    const clone = decoded.elements[0];
    if (!clone || (clone.type !== 'arrow' && clone.type !== 'line')) throw new Error('no arrow');
    expect(clone.endBinding).toBeNull();
  });

  it('decode rejects foreign payloads', () => {
    expect(decodeClipboard('not json')).toBeNull();
    expect(decodeClipboard(JSON.stringify({ foo: 1 }))).toBeNull();
  });

  it('copied image files travel with the payload', () => {
    const image = {
      ...createRectangle({ x: 0, y: 0, width: 4, height: 4 }),
      type: 'image' as const,
      fileId: 'f1',
      status: 'saved' as const,
    };
    const files = new Map([
      ['f1', { mimeType: 'image/png', dataURL: 'data:image/png;base64,AA==', created: 1 }],
    ]);
    // biome-ignore lint/suspicious/noExplicitAny: constructed literal matches ImageElement
    const decoded = decodeClipboard(encodeClipboard([image as any], files));
    if (!decoded) throw new Error('decode failed');
    expect(Object.keys(decoded.files)).toHaveLength(1);
  });
});
