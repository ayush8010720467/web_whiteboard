import type { Brush, DEFAULT_ELEMENT_STYLES, Element } from '@whiteboard/schema';
import type { Bounds } from '../../geometry/bounds';
import type { Point } from '../../geometry/math';
import type { History } from '../../history/History';
import type { Symmetry } from '../../raster/paintStroke';
import type { RasterLayerStore } from '../../raster/RasterLayerStore';
import type { Viewport } from '../../render/viewport';
import type { Scene } from '../../scene/Scene';
import type { SelectionManager } from '../../selection/SelectionManager';
import type { SnapGuide, SnapResult } from '../../snapping/SnapEngine';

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
  selection: SelectionManager;
  history: History;
  stickyStyles: Partial<typeof DEFAULT_ELEMENT_STYLES> & { brush?: Brush };
  /** Elements drawn on the interactive layer while a gesture is in progress. */
  setDraft(elements: readonly Element[] | null): void;
  /** Rubber-band rectangle drawn on the overlay layer (null = none). */
  setRubberBand(bounds: Bounds | null): void;
  /** Snap a dragged bbox; Editor supplies grid config. */
  snap(moving: Bounds, excludeIds: ReadonlySet<string>): SnapResult;
  /** Alignment guides drawn on the overlay layer (null = none). */
  setSnapGuides(guides: readonly SnapGuide[] | null): void;
  /** Commit a finished element to the scene (records history, selects it). */
  commitElement(element: Element): void;
  /** Post-commit chrome behavior: select the element, return to select tool. */
  onCommitted(element: Element): void;
  /** Open the DOM text editor at a scene point (creates or edits text). */
  beginTextEdit(point: Point): void;
  /** Hold-at-end shape snapping for the pen (user-toggleable). */
  isQuickShapeEnabled(): boolean;
  /** Raster painting facade (paint layers, symmetry, erase mode). */
  raster: RasterFacade;
  requestRender(): void;
}

export interface RasterFacade {
  store: RasterLayerStore;
  /** The active paint layer, creating one over the viewport if none exists. */
  ensureActiveLayer(): Element | null;
  getSymmetry(): Symmetry;
  isEraseMode(): boolean;
  /** Restore a snapshot (stroke cancel); null clears the layer. */
  applySnapshot(layerId: string, snapshot: string | null): void;
  /** Recompose changed pixels in scene coordinates, or the full canvas for null. */
  notifyPainted(layer: Element, bounds: Bounds | null): void;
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
