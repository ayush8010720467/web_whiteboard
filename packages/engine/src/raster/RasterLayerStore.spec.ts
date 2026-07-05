import { createPaintLayer } from '@whiteboard/schema';
import { describe, expect, it } from 'vitest';
import { RasterLayerStore } from './RasterLayerStore';

/** Headless canvas stub — records sizes; 2D ops are e2e territory. */
function stubFactory() {
  const created: { width: number; height: number }[] = [];
  const factory = (width: number, height: number) => {
    created.push({ width, height });
    const ctx = {
      canvas: { width, height },
      clearRect: () => {},
      drawImage: () => {},
    };
    return {
      width,
      height,
      getContext: () => ctx,
      toDataURL: () => `data:image/png;base64,stub-${width}x${height}`,
    } as unknown as HTMLCanvasElement;
  };
  return { factory, created };
}

describe('RasterLayerStore', () => {
  it('lazily creates one backing canvas per layer, sized to the element', () => {
    const { factory, created } = stubFactory();
    const store = new RasterLayerStore(factory);
    const layer = createPaintLayer({ x: 10, y: 10, width: 640, height: 480 });

    const first = store.acquire(layer);
    const second = store.acquire(layer);
    expect(first).toBe(second); // cached
    expect(created).toEqual([{ width: 640, height: 480 }]);
  });

  it('caps backing canvases at the maximum texture size', () => {
    const { factory, created } = stubFactory();
    const store = new RasterLayerStore(factory);
    const huge = createPaintLayer({ x: 0, y: 0, width: 99999, height: 50 });
    store.acquire(huge);
    expect(created[0]?.width).toBeLessThanOrEqual(4096);
  });

  it('retainOnly drops canvases for dead layers', () => {
    const { factory } = stubFactory();
    const store = new RasterLayerStore(factory);
    const a = createPaintLayer({ x: 0, y: 0, width: 10, height: 10 });
    const b = createPaintLayer({ x: 0, y: 0, width: 10, height: 10 });
    store.acquire(a);
    store.acquire(b);
    expect(store.size).toBe(2);
    store.retainOnly(new Set([a.id]));
    expect(store.size).toBe(1);
  });

  it('snapshot() exports the backing canvas for persistence', () => {
    const { factory } = stubFactory();
    const store = new RasterLayerStore(factory);
    const layer = createPaintLayer({ x: 0, y: 0, width: 320, height: 200 });
    store.acquire(layer);
    expect(store.snapshot(layer.id)).toContain('stub-320x200');
    expect(store.snapshot('missing')).toBeNull();
  });
});
