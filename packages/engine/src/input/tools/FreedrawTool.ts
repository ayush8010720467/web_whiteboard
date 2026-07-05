import {
  createEllipse,
  createFreedraw,
  createLine,
  createRectangle,
  type Element,
  normalizePoints,
} from '@whiteboard/schema';
import type { Point } from '../../geometry/math';
import { fitShapeToStroke } from '../../geometry/quickShape';
import type { EnginePointerEvent, Tool, ToolContext } from './Tool';

const MIN_POINTS = 2;
export const QUICKSHAPE_HOLD_MS = 650;

/**
 * Stabilizer: pull each new point toward the previous by `streamline`.
 * NOTE: no longer applied at capture time — destructive capture smoothing
 * flattened tight zigzags to ~40% of their amplitude and made the stroke lag
 * the cursor. Points are stored RAW; perfect-freehand smooths at render time
 * via the element's `streamline` (non-destructive). Kept as a utility.
 */
export function applyStreamline(prev: Point, next: Point, streamline: number): Point {
  return [
    prev[0] + (next[0] - prev[0]) * (1 - streamline),
    prev[1] + (next[1] - prev[1]) * (1 - streamline),
  ];
}

export class FreedrawTool implements Tool {
  readonly id = 'freedraw';
  readonly cursor = 'crosshair';
  private points: Point[] = [];
  private pressures: number[] = [];
  private pointerType: EnginePointerEvent['pointerType'] = 'mouse';
  private active = false;
  private holdTimer: ReturnType<typeof setTimeout> | null = null;
  private snapped: Element | null = null;

  onPointerDown(e: EnginePointerEvent, ctx: ToolContext): void {
    this.active = true;
    this.snapped = null;
    this.pointerType = e.pointerType;
    this.points = [e.scenePoint];
    this.pressures = [e.pressure || 0.5];
    this.armHoldTimer(ctx);
  }

  onPointerMove(e: EnginePointerEvent, ctx: ToolContext): void {
    if (!this.active) return;
    const prev = this.points[this.points.length - 1];
    if (!prev) return;
    const next = e.scenePoint;
    // Ignore micro-movements (they'd defeat hold detection).
    if (Math.hypot(next[0] - prev[0], next[1] - prev[1]) < 0.5) return;
    this.snapped = null;
    this.points.push(next);
    this.pressures.push(e.pressure || 0.5);
    ctx.setDraft([this.buildFreedraw(ctx)]);
    this.armHoldTimer(ctx);
  }

  onPointerUp(e: EnginePointerEvent, ctx: ToolContext): void {
    if (!this.active) return;
    const snapped = this.snapped;
    const points = this.points;
    const pressures = this.pressures;
    // Flush the release position so the stroke reaches exactly where the
    // pointer let go (browsers often skip the final move event).
    const last = points[points.length - 1];
    if (last && Math.hypot(e.scenePoint[0] - last[0], e.scenePoint[1] - last[1]) > 0.01) {
      points.push(e.scenePoint);
      pressures.push(e.pressure || pressures[pressures.length - 1] || 0.5);
    }
    this.reset(ctx);
    if (snapped) {
      ctx.commitElement(snapped);
      return;
    }
    if (points.length < MIN_POINTS) return;
    ctx.commitElement(this.buildFreedrawFrom(points, pressures, ctx));
  }

  onCancel(ctx: ToolContext): void {
    this.reset(ctx);
  }

  /** Hold still at the end of a stroke → snap it to a recognized shape. */
  private armHoldTimer(ctx: ToolContext): void {
    if (!ctx.isQuickShapeEnabled()) return;
    // Painting brushes never snap — a paused airbrush pass is still painting.
    if ((ctx.stickyStyles.brush ?? 'ink') !== 'ink') return;
    if (this.holdTimer) clearTimeout(this.holdTimer);
    this.holdTimer = setTimeout(() => {
      if (!this.active || this.points.length < 8) return;
      const fit = fitShapeToStroke(this.points);
      if (!fit) return;
      this.snapped = this.buildSnapped(fit, ctx);
      ctx.setDraft([this.snapped]);
    }, QUICKSHAPE_HOLD_MS);
  }

  private buildSnapped(
    fit: NonNullable<ReturnType<typeof fitShapeToStroke>>,
    ctx: ToolContext,
  ): Element {
    const common = { styles: ctx.stickyStyles, index: ctx.scene.nextIndex() };
    if (fit.kind === 'line') {
      return createLine({
        x: fit.start[0],
        y: fit.start[1],
        points: [
          [0, 0],
          [fit.end[0] - fit.start[0], fit.end[1] - fit.start[1]],
        ],
        ...common,
      });
    }
    const factory = fit.kind === 'rectangle' ? createRectangle : createEllipse;
    return factory({ x: fit.x, y: fit.y, width: fit.width, height: fit.height, ...common });
  }

  private buildFreedraw(ctx: ToolContext): Element {
    return this.buildFreedrawFrom(this.points, this.pressures, ctx);
  }

  private buildFreedrawFrom(points: Point[], pressures: number[], ctx: ToolContext): Element {
    const first = points[0] ?? [0, 0];
    const rel = points.map((p) => [p[0] - first[0], p[1] - first[1]] as [number, number]);
    const normalized = normalizePoints(first[0], first[1], rel);
    const { brush, ...styles } = ctx.stickyStyles;
    return createFreedraw({
      x: normalized.x,
      y: normalized.y,
      points: normalized.points,
      pressures,
      simulatePressure: this.pointerType !== 'pen',
      brush: brush ?? 'ink',
      styles,
      index: ctx.scene.nextIndex(),
    });
  }

  private reset(ctx: ToolContext): void {
    this.active = false;
    if (this.holdTimer) clearTimeout(this.holdTimer);
    this.holdTimer = null;
    this.snapped = null;
    this.points = [];
    this.pressures = [];
    ctx.setDraft(null);
  }
}
