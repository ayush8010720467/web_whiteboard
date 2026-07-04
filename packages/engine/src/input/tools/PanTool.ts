import type { Point } from '../../geometry/math';
import type { EnginePointerEvent, Tool, ToolContext } from './Tool';

export class PanTool implements Tool {
  readonly id = 'pan';
  readonly cursor = 'grab';
  private last: Point | null = null;

  onPointerDown(e: EnginePointerEvent): void {
    this.last = e.screenPoint;
  }

  onPointerMove(e: EnginePointerEvent, ctx: ToolContext): void {
    if (!this.last) return;
    ctx.viewport.panBy(e.screenPoint[0] - this.last[0], e.screenPoint[1] - this.last[1]);
    this.last = e.screenPoint;
  }

  onPointerUp(): void {
    this.last = null;
  }

  onCancel(): void {
    this.last = null;
  }
}
