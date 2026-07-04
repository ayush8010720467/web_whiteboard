import type { DEFAULT_ELEMENT_STYLES, Element } from '@whiteboard/schema';
import type { Point } from '../../geometry/math';
import type { Viewport } from '../../render/viewport';
import type { Scene } from '../../scene/Scene';

export interface EnginePointerEvent {
  scenePoint: Point;
  screenPoint: Point;
  pressure: number;
  buttons: number;
  pointerType: 'mouse' | 'pen' | 'touch';
  shiftKey: boolean;
  altKey: boolean;
  ctrlOrMeta: boolean;
}

/** Style defaults new elements inherit ("sticky styles"). Mutable copy per editor. */
export type StickyStyles = {
  -readonly [K in keyof typeof DEFAULT_ELEMENT_STYLES]: string | number;
};

export interface ToolContext {
  scene: Scene;
  viewport: Viewport;
  stickyStyles: Partial<typeof DEFAULT_ELEMENT_STYLES>;
  /** Elements drawn on the interactive layer while a gesture is in progress. */
  setDraft(elements: readonly Element[] | null): void;
  /** Commit a finished element to the scene (history hooks in here later). */
  commitElement(element: Element): void;
  requestRender(): void;
}

export interface Tool {
  readonly id: string;
  readonly cursor: string;
  onPointerDown(e: EnginePointerEvent, ctx: ToolContext): void;
  onPointerMove(e: EnginePointerEvent, ctx: ToolContext): void;
  onPointerUp(e: EnginePointerEvent, ctx: ToolContext): void;
  /** Escape mid-gesture; must leave the tool idle with no side effects. */
  onCancel(ctx: ToolContext): void;
}
