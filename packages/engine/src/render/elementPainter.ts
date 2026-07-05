import type { BinaryFileData, Element } from '@whiteboard/schema';
import { getStroke } from 'perfect-freehand';
import type { RoughCanvas } from 'roughjs/bin/canvas';
import { fontString } from '../text/measure';
import { renderBrushStroke } from './brush';
import { RoughCache } from './roughCache';

/**
 * Draws elements onto any 2D context — shared by the live Renderer and the
 * PNG exporter so screen and export can never drift.
 */
export class ElementPainter {
  private cache = new RoughCache();
  private imageCache = new Map<string, HTMLImageElement | 'loading'>();

  constructor(
    private getFile: (fileId: string) => BinaryFileData | undefined,
    private onImageLoaded?: () => void,
    /** Runtime pixels for paint layers (live editor passes its store). */
    private getRasterCanvas?: (element: Element) => HTMLCanvasElement | null,
  ) {}

  retainOnly(aliveIds: ReadonlySet<string>): void {
    this.cache.retainOnly(aliveIds);
  }

  /** Draw `element` with its own transform applied about its center. */
  draw(ctx: CanvasRenderingContext2D, rough: RoughCanvas, element: Element): void {
    ctx.save();
    ctx.globalAlpha = element.opacity / 100;
    const cx = element.x + element.width / 2;
    const cy = element.y + element.height / 2;
    ctx.translate(cx, cy);
    if (element.angle !== 0) ctx.rotate(element.angle);
    ctx.translate(-element.width / 2, -element.height / 2);
    this.drawLocal(ctx, rough, element);
    ctx.restore();
  }

  /** Draw in local coords (origin = element top-left, unrotated). */
  private drawLocal(ctx: CanvasRenderingContext2D, rough: RoughCanvas, element: Element): void {
    switch (element.type) {
      case 'text':
        this.drawText(ctx, element);
        return;
      case 'freedraw':
        this.drawFreedraw(ctx, element);
        return;
      case 'frame':
        this.drawFrame(ctx, element);
        return;
      case 'image':
        this.drawImage(ctx, element);
        return;
      case 'paintlayer':
        this.drawPaintLayer(ctx, element);
        return;
      default:
        for (const drawable of this.cache.get(element)) {
          rough.draw(drawable);
        }
    }
  }

  private drawText(ctx: CanvasRenderingContext2D, element: Element): void {
    if (element.type !== 'text') return;
    ctx.font = fontString(element.fontSize, element.fontFamily);
    ctx.fillStyle = element.strokeColor;
    ctx.textBaseline = 'top';
    ctx.textAlign = element.textAlign;
    const anchorX =
      element.textAlign === 'center'
        ? element.width / 2
        : element.textAlign === 'right'
          ? element.width
          : 0;
    const lineStep = element.fontSize * element.lineHeight;
    const linePad = ((element.lineHeight - 1) * element.fontSize) / 2;
    const lines = element.text.split('\n');
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i] ?? '', anchorX, i * lineStep + linePad);
    }
  }

  private drawFreedraw(ctx: CanvasRenderingContext2D, element: Element): void {
    if (element.type !== 'freedraw') return;
    if (element.brush !== 'ink') {
      renderBrushStroke(ctx, element);
      return;
    }
    // Painting support: a background color fills the stroke's interior
    // (the raw point polygon) underneath the ink — closed strokes become
    // solid shapes, like a brushed fill.
    if (element.backgroundColor !== 'transparent' && element.points.length > 2) {
      const interior = new Path2D();
      const start = element.points[0];
      if (start) {
        interior.moveTo(start[0], start[1]);
        for (const [x, y] of element.points.slice(1)) {
          interior.lineTo(x, y);
        }
        interior.closePath();
        ctx.fillStyle = element.backgroundColor;
        ctx.fill(interior);
      }
    }
    const outline = freedrawOutline(element);
    if (outline.length === 0) return;
    const path = new Path2D();
    const first = outline[0];
    if (!first) return;
    path.moveTo(first[0] ?? 0, first[1] ?? 0);
    for (const [x, y] of outline.slice(1)) {
      path.lineTo(x ?? 0, y ?? 0);
    }
    path.closePath();
    ctx.fillStyle = element.strokeColor;
    ctx.fill(path);
  }

  private drawFrame(ctx: CanvasRenderingContext2D, element: Element): void {
    if (element.type !== 'frame') return;
    ctx.strokeStyle = 'rgba(128, 128, 128, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0, 0, element.width, element.height);
    ctx.font = fontString(12, 'normal');
    ctx.fillStyle = 'rgba(128, 128, 128, 0.9)';
    ctx.textBaseline = 'bottom';
    ctx.textAlign = 'left';
    ctx.fillText(element.name, 0, -6);
  }

  private drawPaintLayer(ctx: CanvasRenderingContext2D, element: Element): void {
    if (element.type !== 'paintlayer' || element.hidden) return;
    // Live pixels first; exports without a store fall back to the snapshot.
    const live = this.getRasterCanvas?.(element);
    ctx.globalCompositeOperation =
      element.blendMode === 'normal' ? 'source-over' : element.blendMode;
    if (live) {
      ctx.drawImage(live, 0, 0, element.width, element.height);
    } else if (element.fileId) {
      const file = this.getFile(element.fileId);
      if (file) {
        const cached = this.imageCache.get(element.fileId);
        if (cached instanceof HTMLImageElement) {
          ctx.drawImage(cached, 0, 0, element.width, element.height);
        } else if (cached !== 'loading') {
          this.imageCache.set(element.fileId, 'loading');
          const image = new Image();
          image.onload = () => {
            this.imageCache.set(element.fileId as string, image);
            this.onImageLoaded?.();
          };
          image.src = file.dataURL;
        }
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  private drawImage(ctx: CanvasRenderingContext2D, element: Element): void {
    if (element.type !== 'image') return;
    const cached = this.imageCache.get(element.fileId);
    if (cached instanceof HTMLImageElement) {
      ctx.drawImage(cached, 0, 0, element.width, element.height);
      return;
    }
    if (cached === 'loading') return;
    const file = this.getFile(element.fileId);
    if (!file) return;
    this.imageCache.set(element.fileId, 'loading');
    const image = new Image();
    image.onload = () => {
      this.imageCache.set(element.fileId, image);
      this.onImageLoaded?.();
    };
    image.src = file.dataURL;
  }
}

/** perfect-freehand outline polygon for a freedraw element (local coords). */
export function freedrawOutline(element: Element): number[][] {
  if (element.type !== 'freedraw') return [];
  const input = element.points.map((p, i) => ({
    x: p[0],
    y: p[1],
    pressure: element.pressures[i] ?? 0.5,
  }));
  return getStroke(input, {
    size: element.strokeWidth * 4,
    thinning: 0.6,
    smoothing: 0.5,
    // Points are stored RAW; the element's stabilizer strength smooths here,
    // non-destructively — detail strokes keep their geometry.
    streamline: element.streamline,
    simulatePressure: element.simulatePressure,
    last: true,
  });
}
