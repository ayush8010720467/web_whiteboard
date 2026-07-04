import type { BinaryFileData, Element } from '@whiteboard/schema';
import rough from 'roughjs';
import { getElementBounds } from '../geometry/bounds';
import { ElementPainter } from '../render/elementPainter';

const EXPORT_PADDING = 20;

export interface ExportBounds {
  minX: number;
  minY: number;
  width: number;
  height: number;
}

export function exportBoundsOf(elements: readonly Element[]): ExportBounds | null {
  if (elements.length === 0) return null;
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const el of elements) {
    const b = getElementBounds(el);
    minX = Math.min(minX, b.minX);
    minY = Math.min(minY, b.minY);
    maxX = Math.max(maxX, b.maxX);
    maxY = Math.max(maxY, b.maxY);
  }
  return {
    minX: minX - EXPORT_PADDING,
    minY: minY - EXPORT_PADDING,
    width: maxX - minX + EXPORT_PADDING * 2,
    height: maxY - minY + EXPORT_PADDING * 2,
  };
}

export interface RasterExportOptions {
  scale?: number;
  background?: string | null;
}

/**
 * Render elements to a PNG data URL using the SAME painter as the screen.
 * Waits one image-load round for async image elements before final paint.
 */
export async function exportToPng(
  elements: readonly Element[],
  files: ReadonlyMap<string, BinaryFileData>,
  options: RasterExportOptions = {},
): Promise<string | null> {
  const bounds = exportBoundsOf(elements);
  if (!bounds) return null;
  const scale = options.scale ?? 2;

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bounds.width * scale));
  canvas.height = Math.max(1, Math.round(bounds.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const paint = () => {
    ctx.setTransform(scale, 0, 0, scale, -bounds.minX * scale, -bounds.minY * scale);
    if (options.background !== null) {
      ctx.save();
      ctx.fillStyle = options.background ?? '#ffffff';
      ctx.fillRect(bounds.minX, bounds.minY, bounds.width, bounds.height);
      ctx.restore();
    }
    const rc = rough.canvas(canvas);
    const painter = new ElementPainter((fileId) => files.get(fileId));
    for (const element of elements) {
      painter.draw(ctx, rc, element);
    }
  };

  paint();
  // Async images resolve after the first paint — give them a tick and repaint.
  if (elements.some((el) => el.type === 'image')) {
    await new Promise((resolve) => setTimeout(resolve, 50));
    paint();
  }
  return canvas.toDataURL('image/png');
}
