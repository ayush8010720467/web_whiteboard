import { describe, expect, it } from 'vitest';
import { createPaintLayer, ElementSchema, PaintLayerElementSchema } from './index';

describe('paint layer elements', () => {
  it('round-trips through schema and union', () => {
    const layer = createPaintLayer({ x: 0, y: 0, width: 800, height: 600, name: 'Layer 1' });
    expect(PaintLayerElementSchema.parse(layer)).toEqual(layer);
    expect(ElementSchema.parse(layer)).toEqual(layer);
  });

  it('defaults: normal blend, visible, no snapshot yet', () => {
    const layer = createPaintLayer({ x: 0, y: 0, width: 100, height: 100 });
    expect(layer.blendMode).toBe('normal');
    expect(layer.hidden).toBe(false);
    expect(layer.fileId).toBeNull();
    expect(layer.name).toBe('Layer');
  });

  it('accepts blend modes and rejects unknown ones', () => {
    const layer = createPaintLayer({ x: 0, y: 0, width: 10, height: 10 });
    expect(PaintLayerElementSchema.parse({ ...layer, blendMode: 'multiply' }).blendMode).toBe(
      'multiply',
    );
    expect(PaintLayerElementSchema.safeParse({ ...layer, blendMode: 'nope' }).success).toBe(false);
  });
});
