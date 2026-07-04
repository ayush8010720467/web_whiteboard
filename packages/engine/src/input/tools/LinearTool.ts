import { createArrow, createLine, type Element } from '@whiteboard/schema';
import { distance, type Point } from '../../geometry/math';
import { bindArrowEnd } from '../../scene/binding';
import { findBindableShape } from '../../selection/hitTest';
import type { EnginePointerEvent, Tool, ToolContext } from './Tool';

export type LinearKind = 'line' | 'arrow';

const MIN_LENGTH = 4;
const BINDING_TOLERANCE = 12;

/** Drag-to-draw 2-point lines/arrows; endpoints bind to shapes on release. */
export class LinearTool implements Tool {
  readonly cursor = 'crosshair';
  private start: Point | null = null;
  private template: Element | null = null;

  constructor(readonly id: LinearKind) {}

  onPointerDown(e: EnginePointerEvent, ctx: ToolContext): void {
    this.start = e.scenePoint;
    const factory = this.id === 'arrow' ? createArrow : createLine;
    this.template = factory({
      x: e.scenePoint[0],
      y: e.scenePoint[1],
      points: [
        [0, 0],
        [0, 0],
      ],
      styles: ctx.stickyStyles,
      index: ctx.scene.nextIndex(),
    });
  }

  onPointerMove(e: EnginePointerEvent, ctx: ToolContext): void {
    if (!this.start || !this.template) return;
    ctx.setDraft([this.buildElement(e)]);
  }

  onPointerUp(e: EnginePointerEvent, ctx: ToolContext): void {
    if (!this.start || !this.template) return;
    const element = this.buildElement(e);
    const start = this.start;
    this.reset(ctx);
    if (distance(start, e.scenePoint) < MIN_LENGTH) return;

    // Creation + bindings are one undo step.
    ctx.history.startBatch();
    ctx.scene.add(element);
    const tolerance = BINDING_TOLERANCE / ctx.viewport.zoom;
    const startShape = findBindableShape(ctx.scene, start, tolerance);
    if (startShape) bindArrowEnd(ctx.scene, element.id, 'start', startShape.id);
    const endShape = findBindableShape(ctx.scene, e.scenePoint, tolerance);
    if (endShape && endShape.id !== startShape?.id) {
      bindArrowEnd(ctx.scene, element.id, 'end', endShape.id);
    }
    ctx.history.commitBatch();
    ctx.onCommitted(element);
  }

  onCancel(ctx: ToolContext): void {
    this.reset(ctx);
  }

  private buildElement(e: EnginePointerEvent): Element {
    if (!this.start || !this.template) throw new Error('no active gesture');
    let dx = e.scenePoint[0] - this.start[0];
    let dy = e.scenePoint[1] - this.start[1];
    if (e.shiftKey) {
      // Constrain to 15° increments.
      const len = Math.hypot(dx, dy);
      const snapped = (Math.round(Math.atan2(dy, dx) / (Math.PI / 12)) * Math.PI) / 12;
      dx = len * Math.cos(snapped);
      dy = len * Math.sin(snapped);
    }
    const points: [number, number][] = [
      [0, 0],
      [dx, dy],
    ];
    return {
      ...this.template,
      points,
      width: Math.abs(dx),
      height: Math.abs(dy),
    } as Element;
  }

  private reset(ctx: ToolContext): void {
    this.start = null;
    this.template = null;
    ctx.setDraft(null);
  }
}
