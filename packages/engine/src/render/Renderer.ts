import type { BinaryFileData, Element } from '@whiteboard/schema';
import { getStroke } from 'perfect-freehand';
import rough from 'roughjs';
import type { RoughCanvas } from 'roughjs/bin/canvas';
import type { Bounds } from '../geometry/bounds';
import { getElementsInRect } from '../scene/culling';
import type { Scene } from '../scene/Scene';
import { getTransformHandles, HANDLE_SCREEN_SIZE } from '../selection/transformHandles';
import type { SnapGuide } from '../snapping/SnapEngine';
import { fontString } from '../text/measure';
import { RoughCache } from './roughCache';
import type { Viewport } from './viewport';

export interface RendererOptions {
  getDraft(): readonly Element[] | null;
  isGridEnabled(): boolean;
  gridSize(): number;
  getSelectedElements(): readonly Element[];
  getRubberBand(): Bounds | null;
  /** Element being edited in the DOM textarea — skipped by the canvas. */
  getEditingId(): string | null;
  getSnapGuides(): readonly SnapGuide[] | null;
  getFile(fileId: string): BinaryFileData | undefined;
}

const ACCENT = '#6965db';
const ACCENT_FILL = 'rgba(105, 101, 219, 0.08)';

interface Layer {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  rough: RoughCanvas;
}

const GRID_COLOR = 'rgba(128, 128, 128, 0.18)';

/**
 * Three stacked canvases:
 *   static      committed elements + grid — redraws only when scene/viewport change
 *   interactive in-progress gesture (tool draft) — redraws while dirty
 *   overlay     selection chrome, guides (from M2)
 * A single rAF loop runs only while something is dirty (render-on-change).
 */
export class Renderer {
  private layers: { static: Layer; interactive: Layer; overlay: Layer };
  private dirty = { static: true, interactive: true, overlay: true };
  private rafId: number | null = null;
  private cache = new RoughCache();
  private imageCache = new Map<string, HTMLImageElement | 'loading'>();
  private disposers: (() => void)[] = [];
  private observer: ResizeObserver;
  private width = 0;
  private height = 0;

  constructor(
    private host: HTMLElement,
    private scene: Scene,
    private viewport: Viewport,
    private options: RendererOptions,
  ) {
    this.layers = {
      static: this.createLayer(1),
      interactive: this.createLayer(2),
      overlay: this.createLayer(3),
    };
    this.disposers.push(
      scene.onChange(() => {
        this.markDirty('static');
        this.markDirty('overlay'); // selection outlines track element geometry
      }),
      viewport.onChange(() => {
        this.markDirty('static');
        this.markDirty('interactive');
        this.markDirty('overlay');
      }),
    );
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
    this.resize();
  }

  markDirty(layer: keyof typeof this.dirty): void {
    this.dirty[layer] = true;
    this.schedule();
  }

  destroy(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.observer.disconnect();
    for (const dispose of this.disposers) dispose();
    for (const layer of Object.values(this.layers)) layer.canvas.remove();
  }

  private createLayer(zIndex: number): Layer {
    const canvas = document.createElement('canvas');
    canvas.style.position = 'absolute';
    canvas.style.inset = '0';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.zIndex = String(zIndex);
    this.host.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2d context unavailable');
    return { canvas, ctx, rough: rough.canvas(canvas) };
  }

  private resize(): void {
    const dpr = window.devicePixelRatio || 1;
    this.width = this.host.clientWidth;
    this.height = this.host.clientHeight;
    for (const layer of Object.values(this.layers)) {
      layer.canvas.width = Math.max(1, this.width * dpr);
      layer.canvas.height = Math.max(1, this.height * dpr);
    }
    this.markDirty('static');
    this.markDirty('interactive');
    this.markDirty('overlay');
  }

  private schedule(): void {
    if (this.rafId !== null) return;
    this.rafId = requestAnimationFrame(() => {
      this.rafId = null;
      this.renderFrame();
      // Park the loop: schedule() re-arms on the next markDirty.
    });
  }

  private renderFrame(): void {
    if (this.dirty.static) {
      this.dirty.static = false;
      this.renderStatic();
    }
    if (this.dirty.interactive) {
      this.dirty.interactive = false;
      this.renderInteractive();
    }
    if (this.dirty.overlay) {
      this.dirty.overlay = false;
      this.renderOverlay();
    }
  }

  private applySceneTransform(ctx: CanvasRenderingContext2D): void {
    const dpr = window.devicePixelRatio || 1;
    const zoom = this.viewport.zoom;
    ctx.setTransform(
      dpr * zoom,
      0,
      0,
      dpr * zoom,
      -this.viewport.scrollX * dpr * zoom,
      -this.viewport.scrollY * dpr * zoom,
    );
  }

  private clearLayer(layer: Layer): void {
    layer.ctx.setTransform(1, 0, 0, 1, 0, 0);
    layer.ctx.clearRect(0, 0, layer.canvas.width, layer.canvas.height);
  }

  private renderStatic(): void {
    const layer = this.layers.static;
    this.clearLayer(layer);
    this.applySceneTransform(layer.ctx);
    if (this.options.isGridEnabled()) this.renderGrid(layer.ctx);
    const visibleRect = this.viewport.getVisibleSceneRect(this.width, this.height);
    const visible = getElementsInRect(this.scene, visibleRect);
    const editingId = this.options.getEditingId();
    for (const element of visible) {
      if (element.id === editingId) continue;
      this.drawElement(layer, element);
    }
    this.cache.retainOnly(new Set(this.scene.getVisibleElements().map((e) => e.id)));
  }

  private renderInteractive(): void {
    const layer = this.layers.interactive;
    this.clearLayer(layer);
    const draft = this.options.getDraft();
    if (!draft || draft.length === 0) return;
    this.applySceneTransform(layer.ctx);
    for (const element of draft) {
      this.drawElement(layer, element);
    }
  }

  private drawElement(layer: Layer, element: Element): void {
    const { ctx } = layer;
    ctx.save();
    ctx.globalAlpha = element.opacity / 100;
    const cx = element.x + element.width / 2;
    const cy = element.y + element.height / 2;
    ctx.translate(cx, cy);
    if (element.angle !== 0) ctx.rotate(element.angle);
    ctx.translate(-element.width / 2, -element.height / 2);
    if (element.type === 'text') {
      this.drawText(ctx, element);
    } else if (element.type === 'freedraw') {
      this.drawFreedraw(ctx, element);
    } else if (element.type === 'frame') {
      this.drawFrame(ctx, element);
    } else if (element.type === 'image') {
      this.drawImage(ctx, element);
    } else {
      for (const drawable of this.cache.get(element)) {
        layer.rough.draw(drawable);
      }
    }
    ctx.restore();
  }

  private drawFrame(ctx: CanvasRenderingContext2D, element: Element): void {
    if (element.type !== 'frame') return;
    const zoom = this.viewport.zoom;
    ctx.strokeStyle = 'rgba(128, 128, 128, 0.7)';
    ctx.lineWidth = 1.5 / zoom;
    ctx.strokeRect(0, 0, element.width, element.height);
    ctx.font = fontString(12 / zoom, 'normal');
    ctx.fillStyle = 'rgba(128, 128, 128, 0.9)';
    ctx.textBaseline = 'bottom';
    ctx.textAlign = 'left';
    ctx.fillText(element.name, 0, -6 / zoom);
  }

  private drawImage(ctx: CanvasRenderingContext2D, element: Element): void {
    if (element.type !== 'image') return;
    const cached = this.imageCache.get(element.fileId);
    if (cached instanceof HTMLImageElement) {
      ctx.drawImage(cached, 0, 0, element.width, element.height);
      return;
    }
    if (cached === 'loading') return;
    const file = this.options.getFile(element.fileId);
    if (!file) return;
    this.imageCache.set(element.fileId, 'loading');
    const image = new Image();
    image.onload = () => {
      this.imageCache.set(element.fileId, image);
      this.markDirty('static');
    };
    image.src = file.dataURL;
  }

  private drawFreedraw(ctx: CanvasRenderingContext2D, element: Element): void {
    if (element.type !== 'freedraw') return;
    const input = element.points.map((p, i) => ({
      x: p[0],
      y: p[1],
      pressure: element.pressures[i] ?? 0.5,
    }));
    const outline = getStroke(input, {
      size: element.strokeWidth * 4,
      thinning: 0.6,
      smoothing: 0.5,
      streamline: 0, // already stabilized at capture time
      simulatePressure: element.simulatePressure,
    });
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
    // Center each line inside its line box.
    const linePad = ((element.lineHeight - 1) * element.fontSize) / 2;
    const lines = element.text.split('\n');
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i] ?? '', anchorX, i * lineStep + linePad);
    }
  }

  private renderOverlay(): void {
    const layer = this.layers.overlay;
    this.clearLayer(layer);
    const { ctx } = layer;
    this.applySceneTransform(ctx);
    const zoom = this.viewport.zoom;

    const selected = this.options.getSelectedElements();
    const single = selected.length === 1 ? selected[0] : null;
    const singleLinear = single && (single.type === 'line' || single.type === 'arrow');
    for (const element of selected) {
      if (element === single && singleLinear) continue; // point handles instead
      this.renderSelectionOutline(ctx, element, zoom);
    }
    if (single) {
      if (singleLinear) {
        this.renderPointHandles(ctx, single, zoom);
      } else {
        this.renderHandles(ctx, single, zoom);
      }
    }

    const snapGuides = this.options.getSnapGuides();
    if (snapGuides) {
      const rect = this.viewport.getVisibleSceneRect(this.width, this.height);
      ctx.save();
      ctx.strokeStyle = '#fa5252';
      ctx.lineWidth = 1 / zoom;
      ctx.beginPath();
      for (const guide of snapGuides) {
        if (guide.axis === 'vertical') {
          ctx.moveTo(guide.position, rect.minY);
          ctx.lineTo(guide.position, rect.maxY);
        } else {
          ctx.moveTo(rect.minX, guide.position);
          ctx.lineTo(rect.maxX, guide.position);
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    const band = this.options.getRubberBand();
    if (band) {
      ctx.save();
      ctx.fillStyle = ACCENT_FILL;
      ctx.strokeStyle = ACCENT;
      ctx.lineWidth = 1 / zoom;
      ctx.setLineDash([4 / zoom, 4 / zoom]);
      ctx.fillRect(band.minX, band.minY, band.maxX - band.minX, band.maxY - band.minY);
      ctx.strokeRect(band.minX, band.minY, band.maxX - band.minX, band.maxY - band.minY);
      ctx.restore();
    }
  }

  private renderSelectionOutline(
    ctx: CanvasRenderingContext2D,
    element: Element,
    zoom: number,
  ): void {
    const pad = 4 / zoom;
    ctx.save();
    const cx = element.x + element.width / 2;
    const cy = element.y + element.height / 2;
    ctx.translate(cx, cy);
    if (element.angle !== 0) ctx.rotate(element.angle);
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 1.5 / zoom;
    ctx.strokeRect(
      -element.width / 2 - pad,
      -element.height / 2 - pad,
      element.width + pad * 2,
      element.height + pad * 2,
    );
    ctx.restore();
  }

  private renderHandles(ctx: CanvasRenderingContext2D, element: Element, zoom: number): void {
    const { handles, rotation } = getTransformHandles(element, zoom);
    const size = HANDLE_SCREEN_SIZE / zoom;
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 1 / zoom;
    for (const [x, y] of Object.values(handles)) {
      ctx.beginPath();
      ctx.rect(x - size / 2, y - size / 2, size, size);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(rotation[0], rotation[1], size / 2 + 1 / zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private renderPointHandles(ctx: CanvasRenderingContext2D, element: Element, zoom: number): void {
    if (element.type !== 'line' && element.type !== 'arrow') return;
    const radius = HANDLE_SCREEN_SIZE / 2 / zoom + 1 / zoom;
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 1 / zoom;
    for (const [px, py] of element.points) {
      ctx.beginPath();
      ctx.arc(element.x + px, element.y + py, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderGrid(ctx: CanvasRenderingContext2D): void {
    const size = this.options.gridSize();
    const rect = this.viewport.getVisibleSceneRect(this.width, this.height);
    const startX = Math.floor(rect.minX / size) * size;
    const startY = Math.floor(rect.minY / size) * size;
    ctx.save();
    ctx.strokeStyle = GRID_COLOR;
    ctx.lineWidth = 1 / this.viewport.zoom;
    ctx.beginPath();
    for (let x = startX; x <= rect.maxX; x += size) {
      ctx.moveTo(x, rect.minY);
      ctx.lineTo(x, rect.maxY);
    }
    for (let y = startY; y <= rect.maxY; y += size) {
      ctx.moveTo(rect.minX, y);
      ctx.lineTo(rect.maxX, y);
    }
    ctx.stroke();
    ctx.restore();
  }
}
