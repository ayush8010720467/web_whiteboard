import { DEFAULT_ELEMENT_STYLES, type Element } from '@whiteboard/schema';
import { type Alignment, alignElements, distributeElements } from './geometry/align';
import type { Bounds } from './geometry/bounds';
import { History } from './history/History';
import { InputManager } from './input/InputManager';
import { LinearTool } from './input/tools/LinearTool';
import { PanTool } from './input/tools/PanTool';
import { SelectionTool } from './input/tools/SelectionTool';
import { ShapeTool } from './input/tools/ShapeTool';
import type { Tool, ToolContext } from './input/tools/Tool';
import { Renderer } from './render/Renderer';
import { Viewport } from './render/viewport';
import { updateBoundArrows } from './scene/binding';
import { groupElements, ungroupElements } from './scene/groups';
import { Scene } from './scene/Scene';
import { bringForward, bringToFront, sendBackward, sendToBack } from './scene/zorder';
import { SelectionManager } from './selection/SelectionManager';

export type ToolId = 'select' | 'pan' | 'rectangle' | 'ellipse' | 'diamond' | 'arrow' | 'line';

export type StyleProps = Pick<
  Element,
  | 'strokeColor'
  | 'backgroundColor'
  | 'fillStyle'
  | 'strokeWidth'
  | 'strokeStyle'
  | 'sloppiness'
  | 'edges'
  | 'opacity'
>;

/** Per-property value across the selection; 'mixed' when values differ. */
export type StyleSummary = { [K in keyof StyleProps]: StyleProps[K] | 'mixed' };

export type ZOrderOp = 'toFront' | 'forward' | 'backward' | 'toBack';

export interface EditorStateSnapshot {
  activeTool: ToolId;
  zoom: number;
  elementCount: number;
  gridEnabled: boolean;
  selectedCount: number;
  canUndo: boolean;
  canRedo: boolean;
  styles: StyleSummary;
  canGroup: boolean;
  canUngroup: boolean;
}

export interface EditorOptions {
  initialElements?: readonly Element[];
}

const KEY_TO_TOOL: Record<string, ToolId> = {
  v: 'select',
  '1': 'select',
  h: 'pan',
  r: 'rectangle',
  '2': 'rectangle',
  o: 'ellipse',
  '4': 'ellipse',
  d: 'diamond',
  '3': 'diamond',
  a: 'arrow',
  '5': 'arrow',
  l: 'line',
  '6': 'line',
};

/**
 * Public engine facade. React (and later MCP) talk to this object only:
 * method calls in, `subscribe`/`getState` out.
 */
export class Editor {
  readonly scene = new Scene();
  readonly viewport = new Viewport();
  readonly selection = new SelectionManager();
  readonly history: History;

  private tools: Record<ToolId, Tool> = {
    select: new SelectionTool(),
    pan: new PanTool(),
    rectangle: new ShapeTool('rectangle'),
    ellipse: new ShapeTool('ellipse'),
    diamond: new ShapeTool('diamond'),
    arrow: new LinearTool('arrow'),
    line: new LinearTool('line'),
  };
  private activeToolId: ToolId = 'select';
  private draft: readonly Element[] | null = null;
  private rubberBand: Bounds | null = null;
  private renderer: Renderer;
  private input: InputManager;
  private toolContext: ToolContext;
  private listeners = new Set<() => void>();
  private snapshot: EditorStateSnapshot | null = null;
  private gridEnabled = true;
  private disposers: (() => void)[] = [];

  constructor(
    private host: HTMLElement,
    options: EditorOptions = {},
  ) {
    this.history = new History(this.scene);
    for (const element of options.initialElements ?? []) {
      this.scene.add(element);
    }
    // Initial content is the document baseline, not an undoable user action.
    this.history.clear();

    this.renderer = new Renderer(host, this.scene, this.viewport, {
      getDraft: () => this.draft,
      isGridEnabled: () => this.gridEnabled,
      gridSize: () => 20,
      getSelectedElements: () => this.getSelectedElements(),
      getRubberBand: () => this.rubberBand,
    });
    this.toolContext = {
      scene: this.scene,
      viewport: this.viewport,
      selection: this.selection,
      history: this.history,
      stickyStyles: { ...DEFAULT_ELEMENT_STYLES },
      setDraft: (elements) => {
        this.draft = elements;
        this.renderer.markDirty('interactive');
      },
      setRubberBand: (bounds) => {
        this.rubberBand = bounds;
        this.renderer.markDirty('overlay');
      },
      commitElement: (element) => {
        this.scene.add(element);
        this.toolContext.onCommitted(element);
      },
      // Excalidraw behavior: newly drawn element is selected and the tool
      // returns to selection.
      onCommitted: (element) => {
        this.selection.set([element.id]);
        this.setTool('select');
      },
      requestRender: () => this.renderer.markDirty('interactive'),
    };
    // Reactive invariant: shape mutations re-derive bound arrow endpoints
    // inside the same history batch.
    this.scene.setReactor((id, patch) => {
      const element = this.scene.get(id);
      if (!element?.boundElements?.length) return;
      if (
        'x' in patch ||
        'y' in patch ||
        'width' in patch ||
        'height' in patch ||
        'angle' in patch ||
        'isDeleted' in patch
      ) {
        updateBoundArrows(this.scene, id);
      }
    });
    this.input = new InputManager(host, this.viewport, {
      getActiveTool: () => this.tools[this.activeToolId],
      getToolContext: () => this.toolContext,
      onShortcut: (key, e) => this.handleShortcut(key, e),
    });
    this.disposers.push(
      this.scene.onChange(() => this.invalidateState()),
      this.viewport.onChange(() => this.invalidateState()),
      this.selection.onChange(() => {
        this.renderer.markDirty('overlay');
        this.invalidateState();
      }),
    );
  }

  setTool(id: ToolId): void {
    if (id === this.activeToolId) return;
    this.tools[this.activeToolId].onCancel(this.toolContext);
    this.activeToolId = id;
    this.input.updateCursor();
    this.invalidateState();
  }

  /** Apply style props to the selection (batched) and remember them as sticky. */
  applyStyle(patch: Partial<StyleProps>): void {
    Object.assign(this.toolContext.stickyStyles, patch);
    if (this.selection.size > 0) {
      this.history.startBatch();
      for (const id of this.selection.selectedIds) {
        const el = this.scene.get(id);
        if (el && !el.locked) this.scene.mutate(id, patch);
      }
      this.history.commitBatch();
    }
    this.invalidateState();
  }

  changeZOrder(op: ZOrderOp): void {
    const ids = [...this.selection.selectedIds];
    if (ids.length === 0) return;
    this.history.startBatch();
    if (op === 'toFront') bringToFront(this.scene, ids);
    else if (op === 'forward') bringForward(this.scene, ids);
    else if (op === 'backward') sendBackward(this.scene, ids);
    else sendToBack(this.scene, ids);
    this.history.commitBatch();
  }

  groupSelection(): void {
    if (this.selection.size < 2) return;
    this.history.startBatch();
    groupElements(this.scene, [...this.selection.selectedIds]);
    this.history.commitBatch();
  }

  ungroupSelection(): void {
    this.history.startBatch();
    ungroupElements(this.scene, [...this.selection.selectedIds]);
    this.history.commitBatch();
  }

  align(alignment: Alignment): void {
    const patches = alignElements(this.getSelectedElements(), alignment);
    if (patches.length === 0) return;
    this.history.startBatch();
    for (const { id, patch } of patches) this.scene.mutate(id, patch);
    this.history.commitBatch();
  }

  distribute(axis: 'x' | 'y'): void {
    const patches = distributeElements(this.getSelectedElements(), axis);
    if (patches.length === 0) return;
    this.history.startBatch();
    for (const { id, patch } of patches) this.scene.mutate(id, patch);
    this.history.commitBatch();
  }

  toggleLockSelection(): void {
    this.history.startBatch();
    for (const id of this.selection.selectedIds) {
      const el = this.scene.get(id);
      if (el) this.scene.mutate(id, { locked: !el.locked });
    }
    this.history.commitBatch();
  }

  deleteSelection(): void {
    if (this.selection.size === 0) return;
    this.history.startBatch();
    for (const id of this.selection.selectedIds) {
      const element = this.scene.get(id);
      if (element && !element.locked) this.scene.mutate(id, { isDeleted: true });
    }
    this.history.commitBatch();
    this.selection.clear();
  }

  undo(): void {
    this.history.undo();
    this.pruneSelection();
    this.invalidateState();
  }

  redo(): void {
    this.history.redo();
    this.pruneSelection();
    this.invalidateState();
  }

  setGridEnabled(enabled: boolean): void {
    if (enabled === this.gridEnabled) return;
    this.gridEnabled = enabled;
    this.renderer.markDirty('static');
    this.invalidateState();
  }

  zoomBy(factor: number): void {
    this.viewport.zoomAt(this.hostCenter(), factor);
  }

  resetZoom(): void {
    this.viewport.setZoom(1, this.hostCenter());
  }

  getState(): EditorStateSnapshot {
    if (!this.snapshot) {
      const selected = this.getSelectedElements();
      this.snapshot = {
        activeTool: this.activeToolId,
        zoom: this.viewport.zoom,
        elementCount: this.scene.getVisibleElements().length,
        gridEnabled: this.gridEnabled,
        selectedCount: this.selection.size,
        canUndo: this.history.canUndo,
        canRedo: this.history.canRedo,
        styles: this.computeStyleSummary(selected),
        canGroup: selected.length >= 2,
        canUngroup: selected.some((el) => el.groupIds.length > 0),
      };
    }
    return this.snapshot;
  }

  private computeStyleSummary(selected: readonly Element[]): StyleSummary {
    const keys: (keyof StyleProps)[] = [
      'strokeColor',
      'backgroundColor',
      'fillStyle',
      'strokeWidth',
      'strokeStyle',
      'sloppiness',
      'edges',
      'opacity',
    ];
    const summary = {} as Record<keyof StyleProps, unknown>;
    if (selected.length === 0) {
      // No selection: the panel edits sticky styles for the next element.
      const sticky = this.toolContext.stickyStyles as Record<string, unknown>;
      for (const key of keys) summary[key] = sticky[key] ?? DEFAULT_ELEMENT_STYLES[key];
      return summary as StyleSummary;
    }
    for (const key of keys) {
      const first = selected[0]?.[key];
      summary[key] = selected.every((el) => el[key] === first) ? first : 'mixed';
    }
    return summary as StyleSummary;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  destroy(): void {
    for (const dispose of this.disposers) dispose();
    this.input.destroy();
    this.renderer.destroy();
    this.listeners.clear();
  }

  private getSelectedElements(): readonly Element[] {
    const result: Element[] = [];
    for (const id of this.selection.selectedIds) {
      const element = this.scene.get(id);
      if (element && !element.isDeleted) result.push(element);
    }
    return result;
  }

  /** Drop selection entries whose elements were removed/tombstoned by undo. */
  private pruneSelection(): void {
    const alive = [...this.selection.selectedIds].filter((id) => {
      const el = this.scene.get(id);
      return el && !el.isDeleted;
    });
    if (alive.length !== this.selection.size) this.selection.set(alive);
  }

  private handleShortcut(key: string, e: KeyboardEvent): boolean {
    if (e.metaKey || e.ctrlKey) {
      if (key === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          this.redo();
        } else {
          this.undo();
        }
        return true;
      }
      if (key === 'g') {
        e.preventDefault();
        if (e.shiftKey) {
          this.ungroupSelection();
        } else {
          this.groupSelection();
        }
        return true;
      }
      if (e.code === 'BracketRight') {
        e.preventDefault();
        this.changeZOrder(e.shiftKey ? 'toFront' : 'forward');
        return true;
      }
      if (e.code === 'BracketLeft') {
        e.preventDefault();
        this.changeZOrder(e.shiftKey ? 'toBack' : 'backward');
        return true;
      }
      return false;
    }
    if (key === 'delete' || key === 'backspace') {
      this.deleteSelection();
      return true;
    }
    const tool = KEY_TO_TOOL[key];
    if (!tool) return false;
    this.setTool(tool);
    return true;
  }

  /** Zoom buttons anchor at the center of the visible canvas. */
  private hostCenter(): [number, number] {
    return [this.host.clientWidth / 2, this.host.clientHeight / 2];
  }

  private invalidateState(): void {
    this.snapshot = null;
    for (const listener of this.listeners) listener();
  }
}
