import { hitTestScene } from '../../selection/hitTest';
import type { EnginePointerEvent, Tool, ToolContext } from './Tool';

const ERASE_TOLERANCE = 8;

/** Stroke eraser: everything touched during the drag is tombstoned as one undo step. */
export class EraserTool implements Tool {
  readonly id = 'eraser';
  readonly cursor = 'cell';
  private active = false;

  onPointerDown(e: EnginePointerEvent, ctx: ToolContext): void {
    this.active = true;
    ctx.history.startBatch();
    this.eraseAt(e, ctx);
  }

  onPointerMove(e: EnginePointerEvent, ctx: ToolContext): void {
    if (!this.active) return;
    this.eraseAt(e, ctx);
  }

  onPointerUp(_e: EnginePointerEvent, ctx: ToolContext): void {
    if (!this.active) return;
    this.active = false;
    ctx.history.commitBatch();
  }

  onCancel(ctx: ToolContext): void {
    if (this.active) ctx.history.cancelBatch();
    this.active = false;
  }

  private eraseAt(e: EnginePointerEvent, ctx: ToolContext): void {
    const hit = hitTestScene(ctx.scene, e.scenePoint, ERASE_TOLERANCE / ctx.viewport.zoom);
    if (hit && !hit.isDeleted) {
      ctx.scene.mutate(hit.id, { isDeleted: true });
      ctx.selection.clear();
    }
  }
}
