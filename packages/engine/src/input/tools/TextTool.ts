import type { EnginePointerEvent, Tool, ToolContext } from './Tool';

/** Click to create/edit text — the editing UI itself is the DOM overlay. */
export class TextTool implements Tool {
  readonly id = 'text';
  readonly cursor = 'text';
  private downAt: [number, number] | null = null;

  onPointerDown(e: EnginePointerEvent): void {
    this.downAt = e.scenePoint;
  }

  onPointerMove(): void {}

  // Open on pointer UP — opening on down lets the release blur the textarea
  // the instant it mounts, committing empty text.
  onPointerUp(_e: EnginePointerEvent, ctx: ToolContext): void {
    if (!this.downAt) return;
    const point = this.downAt;
    this.downAt = null;
    ctx.beginTextEdit(point);
  }

  onCancel(): void {
    this.downAt = null;
  }
}
