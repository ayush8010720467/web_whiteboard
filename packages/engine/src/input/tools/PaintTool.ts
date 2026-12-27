import type { Point } from '../../geometry/math';
import { paintBounds, stampDab, strokeStamps } from '../../raster/paintStroke';
import type { EnginePointerEvent, Tool, ToolContext } from './Tool';

/** Hardness per brush preset — the brush row doubles as a paint-brush picker. */
const BRUSH_HARDNESS: Record<string, number> = {
  ink: 0.9,
  marker: 1.0,
  airbrush: 0.15,
  chalk: 0.7,
};

/**
 * Paints pixels into the active paint layer. Undo is a whole-layer snapshot
 * pair captured around the stroke (bounded canvases keep this cheap).
 */
export class PaintTool implements Tool {
  readonly id = 'paint';
  readonly cursor = 'crosshair';
  private last: Point | null = null;
  private lastPressure = 0.5;
  private layerId: string | null = null;
  private before: string | null = null;

  onPointerDown(e: EnginePointerEvent, ctx: ToolContext): void {
    const layer = ctx.raster.ensureActiveLayer();
    if (!layer) return;
    this.layerId = layer.id;
    this.before = ctx.raster.store.snapshot(layer.id);
    this.last = e.scenePoint;
    this.lastPressure = e.pressure || 0.5;
    this.paintSegment(e.scenePoint, e.pressure || 0.5, ctx);
  }

  onPointerMove(e: EnginePointerEvent, ctx: ToolContext): void {
    if (!this.last || !this.layerId) return;
    this.paintSegment(e.scenePoint, e.pressure || 0.5, ctx);
  }

  onPointerUp(_e: EnginePointerEvent, ctx: ToolContext): void {
    if (!this.layerId) return;
    const after = ctx.raster.store.snapshot(this.layerId);
    // One batch: the raster snapshot pair plus the metadata nudge that lets
    // autosave/collab notice the change — a single undo step.
    ctx.history.startBatch();
    ctx.history.recordRaster(this.layerId, this.before, after);
    ctx.scene.mutate(this.layerId, {});
    ctx.history.commitBatch();
    this.reset();
  }

  onCancel(ctx: ToolContext): void {
    // Revert the partial stroke.
    if (this.layerId) {
      ctx.raster.applySnapshot(this.layerId, this.before);
    }
    this.reset();
  }

  private paintSegment(point: Point, pressure: number, ctx: ToolContext): void {
    const layerId = this.layerId;
    if (!layerId) return;
    const element = ctx.scene.get(layerId);
    if (!element || element.type !== 'paintlayer') return;

    const backing = ctx.raster.store.acquire(element);
    const styles = ctx.stickyStyles;
    const size = (typeof styles.strokeWidth === 'number' ? styles.strokeWidth : 8) * 2;
    const stamps = strokeStamps(
      this.last ? [this.last, point] : [point],
      [this.lastPressure, pressure],
      { size, symmetry: ctx.raster.getSymmetry() },
      element,
    );
    const params = {
      color: typeof styles.strokeColor === 'string' ? styles.strokeColor : '#1e1e1e',
      size,
      hardness: BRUSH_HARDNESS[styles.brush ?? 'marker'] ?? 1,
      flow: ((typeof styles.opacity === 'number' ? styles.opacity : 100) / 100) * 0.7,
      erase: ctx.raster.isEraseMode(),
    };
    for (const stamp of stamps) {
      stampDab(backing.ctx, stamp, params);
    }
    this.last = point;
    this.lastPressure = pressure;
    // For rotated layers, fall back to the full scene transform.
    ctx.raster.notifyPainted(
      element,
      element.angle === 0 ? paintBounds(stamps, size, element, backing.canvas) : null,
    );
  }

  private reset(): void {
    this.last = null;
    this.layerId = null;
    this.before = null;
  }
}
