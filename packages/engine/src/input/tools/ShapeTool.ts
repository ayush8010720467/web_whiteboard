import {
  type CreateElementOptions,
  createDiamond,
  createEllipse,
  createFrame,
  createRectangle,
  type Element,
} from '@whiteboard/schema';
import type { Point } from '../../geometry/math';
import type { EnginePointerEvent, Tool, ToolContext } from './Tool';

export type ShapeKind = 'rectangle' | 'ellipse' | 'diamond' | 'frame';

const FACTORY: Record<ShapeKind, (opts: CreateElementOptions) => Element> = {
  rectangle: createRectangle,
  ellipse: createEllipse,
  diamond: createDiamond,
  frame: createFrame,
};

/** Below this size (both dims) a drag is treated as an accidental click. */
const MIN_SIZE = 2;

export class ShapeTool implements Tool {
  readonly cursor = 'crosshair';
  private start: Point | null = null;
  private template: Element | null = null;

  constructor(readonly id: ShapeKind) {}

  onPointerDown(e: EnginePointerEvent, ctx: ToolContext): void {
    this.start = e.scenePoint;
    // Created once per gesture so seed/id are stable while dragging.
    this.template = FACTORY[this.id]({
      x: e.scenePoint[0],
      y: e.scenePoint[1],
      width: 0,
      height: 0,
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
    this.reset(ctx);
    if (element.width < MIN_SIZE && element.height < MIN_SIZE) return;
    ctx.commitElement(element);
  }

  onCancel(ctx: ToolContext): void {
    this.reset(ctx);
  }

  private buildElement(e: EnginePointerEvent): Element {
    if (!this.start || !this.template) throw new Error('no active gesture');
    const [sx, sy] = this.start;
    let [cx, cy] = e.scenePoint;
    if (e.shiftKey) {
      // Constrain to a square, preserving drag direction.
      const side = Math.max(Math.abs(cx - sx), Math.abs(cy - sy));
      cx = sx + Math.sign(cx - sx || 1) * side;
      cy = sy + Math.sign(cy - sy || 1) * side;
    }
    return {
      ...this.template,
      x: Math.min(sx, cx),
      y: Math.min(sy, cy),
      width: Math.abs(cx - sx),
      height: Math.abs(cy - sy),
    };
  }

  private reset(ctx: ToolContext): void {
    this.start = null;
    this.template = null;
    ctx.setDraft(null);
  }
}
