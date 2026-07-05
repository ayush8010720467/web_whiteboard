import type { Element } from '@whiteboard/schema';

export type CanvasFactory = (width: number, height: number) => HTMLCanvasElement;

/** Browser default; tests inject a stub. */
const domFactory: CanvasFactory = (width, height) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
};

export const MAX_LAYER_SIZE = 4096;

interface BackingLayer {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}

/**
 * Runtime pixel storage for paint layers: one backing canvas per layer
 * element, sized to the element (capped). The interface is deliberately
 * narrow so a 256px tile store can replace the single-canvas backing later
 * without touching tools or the renderer.
 */
export class RasterLayerStore {
  private layers = new Map<string, BackingLayer>();

  constructor(private factory: CanvasFactory = domFactory) {}

  get size(): number {
    return this.layers.size;
  }

  /** Get (or lazily create) the backing pixels for a paint layer element. */
  acquire(element: Pick<Element, 'id' | 'width' | 'height'>): BackingLayer {
    const existing = this.layers.get(element.id);
    if (existing) return existing;
    const width = Math.min(MAX_LAYER_SIZE, Math.max(1, Math.round(element.width)));
    const height = Math.min(MAX_LAYER_SIZE, Math.max(1, Math.round(element.height)));
    const canvas = this.factory(width, height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2d context unavailable for paint layer');
    const layer = { canvas, ctx };
    this.layers.set(element.id, layer);
    return layer;
  }

  has(id: string): boolean {
    return this.layers.has(id);
  }

  /** Flattened PNG for persistence/undo. */
  snapshot(id: string): string | null {
    const layer = this.layers.get(id);
    return layer ? layer.canvas.toDataURL('image/png') : null;
  }

  /** Restore pixels from a snapshot (undo / document load). Browser-only. */
  restore(id: string, element: Pick<Element, 'id' | 'width' | 'height'>, dataURL: string): void {
    const layer = this.acquire(element);
    const image = new Image();
    image.onload = () => {
      layer.ctx.clearRect(0, 0, layer.canvas.width, layer.canvas.height);
      layer.ctx.drawImage(image, 0, 0);
      this.onRestored?.(id);
    };
    image.src = dataURL;
  }

  /** Notifies when an async restore finishes (renderer re-composites). */
  onRestored: ((id: string) => void) | null = null;

  retainOnly(aliveIds: ReadonlySet<string>): void {
    for (const id of this.layers.keys()) {
      if (!aliveIds.has(id)) this.layers.delete(id);
    }
  }
}
