import type { BinaryFileData, Element } from '@whiteboard/schema';
import rough from 'roughjs';
import type { RoughCanvas } from 'roughjs/bin/canvas';
import type { Bounds } from '../geometry/bounds';
import { getElementsInRect } from '../scene/culling';
import type { Scene } from '../scene/Scene';
import { getTransformHandles, HANDLE_SCREEN_SIZE } from '../selection/transformHandles';
import type { SnapGuide } from '../snapping/SnapEngine';
import { ElementPainter } from './elementPainter';
import type { Viewport } from './viewport';

export interface RemoteCursor {
  clientId: number;
  name: string;
  color: string;
  /** Scene coords. */
  point: [number, number];
}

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
  getRemoteCursors(): readonly RemoteCursor[];
  /** Live pixels for paint layers. */
  getRasterCanvas(element: Element): HTMLCanvasElement | null;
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
 *   static      committed elements + grid, with local updates for live paint
 *   interactive in-progress gesture (tool draft) — redraws while dirty
 *   overlay     selection chrome, guides (from M2)
 * A single rAF loop runs only while something is dirty (render-on-change).
 */
export class Renderer {
  private layers: { static: Layer; interactive: Layer; overlay: Layer };
  private dirty = { static: true, interactive: true, overlay: true };
  private paintRegion: Bounds | null = null;
  private paintBase: { layer: Layer; top: Element; canClip: boolean } | null = null;
  private rafId: number | null = null;
  private painter: ElementPainter;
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
    this.painter = new ElementPainter(
      (fileId) => this.options.getFile(fileId),
      () => this.markDirty('static'),
      (element) => this.options.getRasterCanvas(element),
    );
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
    if (layer === 'static') this.paintRegion = null;
    this.dirty[layer] = true;
    this.schedule();
  }

  /** Merge pointer samples until the next frame. A full redraw always wins. */
  markPaintDirty(layer: Element, bounds: Bounds | null): void {
    if (this.dirty.static) return;
    // A layer with content above it requires a full ordered composite.
    if (!bounds || this.paintBase?.top !== layer) {
      this.markDirty('static');
      return;
    }
    const region = this.paintRegion;
    this.paintRegion = region
      ? {
          minX: Math.min(region.minX, bounds.minX),
          minY: Math.min(region.minY, bounds.minY),
          maxX: Math.max(region.maxX, bounds.maxX),
          maxY: Math.max(region.maxY, bounds.maxY),
        }
      : bounds;
    this.schedule();
  }

  destroy(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.observer.disconnect();
    for (const dispose of this.disposers) dispose();
    for (const layer of Object.values(this.layers)) layer.canvas.remove();
  }

  private createLayer(zIndex?: number): Layer {
    const canvas = document.createElement('canvas');
    if (zIndex !== undefined) {
      canvas.style.position = 'absolute';
      canvas.style.inset = '0';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.zIndex = String(zIndex);
      this.host.appendChild(canvas);
    }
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
    if (this.dirty.static || this.paintRegion) {
      const region = this.paintRegion;
      this.dirty.static = false;
      this.paintRegion = null;
      this.renderStatic(region);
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

  private clearPaintRegion(ctx: CanvasRenderingContext2D, region: Bounds): void {
    // Clip and clear on device-pixel boundaries to avoid blending a second
    // time over partially cleared pixels at fractional zoom or DPR.
    const dpr = window.devicePixelRatio || 1;
    const [left, top] = this.viewport.sceneToScreen([region.minX, region.minY]);
    const [right, bottom] = this.viewport.sceneToScreen([region.maxX, region.maxY]);
    const x = Math.floor(left * dpr) - 1;
    const y = Math.floor(top * dpr) - 1;
    const width = Math.ceil(right * dpr) + 1 - x;
    const height = Math.ceil(bottom * dpr) + 1 - y;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.beginPath();
    ctx.rect(x, y, width, height);
    ctx.clip();
    ctx.clearRect(x, y, width, height);
  }

  private renderStatic(region: Bounds | null): void {
    const layer = this.layers.static;
    if (!region) this.renderBase();
    if (!this.paintBase) return;
    layer.ctx.save();
    if (region && this.paintBase.canClip) this.clearPaintRegion(layer.ctx, region);
    else this.clearLayer(layer);
    layer.ctx.drawImage(this.paintBase.layer.canvas, 0, 0);
    this.applySceneTransform(layer.ctx);
    this.drawElement(layer, this.paintBase.top);
    layer.ctx.restore();
  }

  /** Cache the scene under a topmost paint layer to reveal it when erasing or blending. */
  private renderBase(): void {
    const visibleRect = this.viewport.getVisibleSceneRect(this.width, this.height);
    const visible = getElementsInRect(this.scene, visibleRect);
    const top = visible.at(-1);
    let layer = this.layers.static;
    if (top?.type === 'paintlayer' && !top.hidden && top.angle === 0) {
      const base = this.paintBase?.layer ?? this.createLayer();
      const { width, height } = layer.canvas;
      if (base.canvas.width !== width) base.canvas.width = width;
      if (base.canvas.height !== height) base.canvas.height = height;
      // At fractional scale, clipping can change drawImage's interpolation.
      // Still reuse the cached scene, but composite the two full bitmaps.
      const backing = this.options.getRasterCanvas(top);
      const scale = this.viewport.zoom * (window.devicePixelRatio || 1);
      const canClip =
        !!backing &&
        Number.isInteger((top.width * scale) / backing.width) &&
        Number.isInteger((top.height * scale) / backing.height);
      this.paintBase = { layer: base, top, canClip };
      layer = base;
    } else {
      this.paintBase = null;
    }
    this.clearLayer(layer);
    this.applySceneTransform(layer.ctx);
    if (this.options.isGridEnabled()) this.renderGrid(layer.ctx);
    const editingId = this.options.getEditingId();
    for (const element of visible) {
      if (element.id === editingId || element === this.paintBase?.top) continue;
      this.drawElement(layer, element);
    }
    this.painter.retainOnly(new Set(this.scene.getVisibleElements().map((e) => e.id)));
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
    this.painter.draw(layer.ctx, layer.rough, element);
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

    // Remote collaborator cursors: pointer triangle + name tag.
    for (const cursor of this.options.getRemoteCursors()) {
      const [x, y] = cursor.point;
      const s = 1 / zoom;
      ctx.save();
      ctx.fillStyle = cursor.color;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 12 * s, y + 4 * s);
      ctx.lineTo(x + 5 * s, y + 5 * s);
      ctx.lineTo(x + 4 * s, y + 12 * s);
      ctx.closePath();
      ctx.fill();
      ctx.font = `${11 * s}px sans-serif`;
      const label = cursor.name;
      const width = ctx.measureText(label).width;
      ctx.globalAlpha = 0.9;
      ctx.fillRect(x + 10 * s, y + 14 * s, width + 10 * s, 16 * s);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(label, x + 15 * s, y + 22 * s);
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
