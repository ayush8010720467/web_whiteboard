import {
  type BinaryFileData,
  type BlendMode,
  type Brush,
  createImage,
  createPaintLayer,
  createText,
  DEFAULT_ELEMENT_STYLES,
  DEFAULT_FONT_SIZE,
  DEFAULT_LINE_HEIGHT,
  type Element,
  migrateDocument,
  newFileId,
  type WhiteboardDocument,
} from '@whiteboard/schema';
import type { Doc as YDoc } from 'yjs';
import { RecorderFanout, SyncBridge } from './collab/SyncBridge';
import { exportBoundsOf, exportToPng } from './export/raster';
import { exportToSvg } from './export/svg';
import { type Alignment, alignElements, distributeElements } from './geometry/align';
import type { Bounds } from './geometry/bounds';
import { History } from './history/History';
import { InputManager } from './input/InputManager';
import { EraserTool } from './input/tools/EraserTool';
import { FreedrawTool } from './input/tools/FreedrawTool';
import { LinearTool } from './input/tools/LinearTool';
import { PaintTool } from './input/tools/PaintTool';
import { PanTool } from './input/tools/PanTool';
import { SelectionTool } from './input/tools/SelectionTool';
import { ShapeTool } from './input/tools/ShapeTool';
import { TextTool } from './input/tools/TextTool';
import type { Tool, ToolContext } from './input/tools/Tool';
import { decodeClipboard, encodeClipboard } from './persistence/clipboard';
import { loadDocumentIntoScene, sceneToDocument } from './persistence/document';
import type { Symmetry } from './raster/paintStroke';
import { RasterLayerStore } from './raster/RasterLayerStore';
import { type RemoteCursor, Renderer } from './render/Renderer';
import { Viewport } from './render/viewport';
import { updateBoundArrows } from './scene/binding';
import { getBoundText, layoutContainerText } from './scene/containerText';
import { updateFrameMembership } from './scene/frames';
import { groupElements, ungroupElements } from './scene/groups';
import { Scene } from './scene/Scene';
import { bringForward, bringToFront, sendBackward, sendToBack } from './scene/zorder';
import { findBindableShape, hitTest } from './selection/hitTest';
import { SelectionManager } from './selection/SelectionManager';
import { type SnapGuide, snapMovingBounds } from './snapping/SnapEngine';
import { createCanvasTextMeasurer, type TextMeasurer } from './text/measure';

export type ToolId =
  | 'select'
  | 'pan'
  | 'rectangle'
  | 'ellipse'
  | 'diamond'
  | 'arrow'
  | 'line'
  | 'text'
  | 'freedraw'
  | 'eraser'
  | 'frame'
  | 'paint';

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
> & {
  /** Painting brush — applies to freedraw elements only. */
  brush: Brush;
};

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
  /** Text element currently being edited in the DOM overlay. */
  editingTextId: string | null;
  /** Hold-at-end shape snapping for the pen. */
  quickShapeEnabled: boolean;
  /** Paint layers in z-order (bottom → top). */
  paintLayers: readonly PaintLayerInfo[];
  activePaintLayerId: string | null;
  paintSymmetry: Symmetry;
  paintEraseMode: boolean;
}

export interface PaintLayerInfo {
  id: string;
  name: string;
  hidden: boolean;
  blendMode: BlendMode;
  opacity: number;
}

export interface EditorOptions {
  initialElements?: readonly Element[];
  /** localStorage key for scratch autosave; null disables persistence. */
  persistenceKey?: string | null;
}

const DEFAULT_PERSISTENCE_KEY = 'whiteboard.scratch.v1';
const AUTOSAVE_DEBOUNCE_MS = 500;
const AUTOSAVE_MAX_INTERVAL_MS = 10_000;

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
  t: 'text',
  '8': 'text',
  p: 'freedraw',
  '7': 'freedraw',
  e: 'eraser',
  '0': 'eraser',
  f: 'frame',
  '9': 'frame',
  b: 'paint',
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
    text: new TextTool(),
    freedraw: new FreedrawTool(),
    eraser: new EraserTool(),
    frame: new ShapeTool('frame'),
    paint: new PaintTool(),
  };
  private activeToolId: ToolId = 'select';
  private draft: readonly Element[] | null = null;
  private rubberBand: Bounds | null = null;
  private snapGuides: readonly SnapGuide[] | null = null;
  /** Document-level binary payloads (images). */
  readonly files = new Map<string, BinaryFileData>();
  private editingTextId: string | null = null;
  private measurer: TextMeasurer;
  private renderer: Renderer;
  private input: InputManager;
  private toolContext: ToolContext;
  private listeners = new Set<() => void>();
  private snapshot: EditorStateSnapshot | null = null;
  private gridEnabled = true;
  private quickShapeOn = true;
  private remoteCursors: readonly RemoteCursor[] = [];
  /** Runtime pixels for paint layers (persisted as PNG snapshots on save). */
  readonly rasterStore = new RasterLayerStore();
  private activePaintLayerId: string | null = null;
  private paintSymmetry: Symmetry = 'none';
  private paintEraseMode = false;
  private disposers: (() => void)[] = [];
  private persistenceKey: string | null;
  private autosaveTimer: ReturnType<typeof setTimeout> | null = null;
  private lastAutosave = 0;

  constructor(
    private host: HTMLElement,
    options: EditorOptions = {},
  ) {
    this.measurer = createCanvasTextMeasurer();
    this.history = new History(this.scene);
    this.history.rasterApplier = (layerId, snapshot) => this.applyRasterSnapshot(layerId, snapshot);
    this.rasterStore.onRestored = () => this.renderer?.markDirty('static');
    this.persistenceKey =
      options.persistenceKey === undefined ? DEFAULT_PERSISTENCE_KEY : options.persistenceKey;
    if (!this.restoreFromStorage()) {
      for (const element of options.initialElements ?? []) {
        this.scene.add(element);
      }
    }
    // Initial content is the document baseline, not an undoable user action.
    this.history.clear();

    this.renderer = new Renderer(host, this.scene, this.viewport, {
      getDraft: () => this.draft,
      isGridEnabled: () => this.gridEnabled,
      gridSize: () => 20,
      getSelectedElements: () => this.getSelectedElements(),
      getRubberBand: () => this.rubberBand,
      getEditingId: () => this.editingTextId,
      getSnapGuides: () => this.snapGuides,
      getFile: (fileId) => this.files.get(fileId),
      getRemoteCursors: () => this.remoteCursors,
      getRasterCanvas: (element) =>
        element.type === 'paintlayer' ? this.rasterStore.acquire(element).canvas : null,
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
      snap: (moving, excludeIds) =>
        snapMovingBounds(
          this.scene,
          excludeIds,
          moving,
          this.viewport.zoom,
          this.gridEnabled ? 20 : null,
        ),
      setSnapGuides: (guides) => {
        this.snapGuides = guides;
        this.renderer.markDirty('overlay');
      },
      commitElement: (element) => {
        this.scene.add(element);
        this.toolContext.onCommitted(element);
      },
      // Excalidraw behavior: newly drawn element is selected and the tool
      // returns to selection.
      onCommitted: (element) => {
        // A new frame adopts whatever sits inside it.
        if (element.type === 'frame') {
          for (const el of this.scene.getVisibleElements()) {
            if (el.id !== element.id) updateFrameMembership(this.scene, el.id);
          }
        }
        this.selection.set([element.id]);
        this.setTool('select');
      },
      beginTextEdit: (point) => this.beginTextEditAt(point),
      isQuickShapeEnabled: () => this.quickShapeOn,
      raster: {
        store: this.rasterStore,
        ensureActiveLayer: () => this.ensureActivePaintLayer(),
        getSymmetry: () => this.paintSymmetry,
        isEraseMode: () => this.paintEraseMode,
        applySnapshot: (layerId, snapshot) => this.applyRasterSnapshot(layerId, snapshot),
        notifyPainted: (layer, bounds) => this.renderer.markPaintDirty(layer, bounds),
      },
      requestRender: () => this.renderer.markDirty('interactive'),
    };
    // Reactive invariants (same history batch as the triggering mutation):
    // shape mutations re-derive bound arrow endpoints and re-wrap bound text.
    this.scene.setReactor((id, patch) => {
      const element = this.scene.get(id);
      if (!element?.boundElements?.length) return;
      const geometryChanged =
        'x' in patch ||
        'y' in patch ||
        'width' in patch ||
        'height' in patch ||
        'angle' in patch ||
        'isDeleted' in patch;
      if (!geometryChanged) return;
      updateBoundArrows(this.scene, id);
      if (element.boundElements.some((b) => b.type === 'text')) {
        layoutContainerText(this.scene, id, this.measurer);
      }
    });
    this.input = new InputManager(host, this.viewport, {
      getActiveTool: () => this.tools[this.activeToolId],
      getToolContext: () => this.toolContext,
      onShortcut: (key, e) => this.handleShortcut(key, e),
      onDoubleClick: (e) => this.handleDoubleClick(e.scenePoint),
      onEscape: () => {
        if (!this.editingTextId) return false;
        this.commitTextEdit();
        return true;
      },
      onCopy: () => this.copySelection(),
      onCut: () => {
        const payload = this.copySelection();
        if (payload) this.deleteSelection();
        return payload;
      },
      onPaste: (text, pastedFiles) => {
        for (const file of pastedFiles) {
          if (!file.type.startsWith('image/')) continue;
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') this.insertImage(reader.result, file.type);
          };
          reader.readAsDataURL(file);
        }
        if (pastedFiles.length > 0) return true;
        return text ? this.pasteClipboard(text) : false;
      },
    });
    this.disposers.push(
      this.scene.onChange(() => this.scheduleAutosave()),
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

  // ── Persistence & export ───────────────────────────────────────

  toDocument(): WhiteboardDocument {
    this.syncPaintSnapshots();
    return sceneToDocument(this.scene, this.files, {
      viewBackgroundColor: '#ffffff',
      gridEnabled: this.gridEnabled,
    });
  }

  /** Load a raw .whiteboard JSON string (file open / restore). */
  loadDocumentJSON(json: string): void {
    const doc = migrateDocument(JSON.parse(json));
    loadDocumentIntoScene(this.scene, doc);
    this.files.clear();
    for (const [fileId, file] of Object.entries(doc.files)) {
      this.files.set(fileId, file);
    }
    this.restorePaintSnapshots();
    this.gridEnabled = doc.appState.gridEnabled;
    this.selection.clear();
    this.history.clear();
    this.renderer.markDirty('static');
    this.invalidateState();
  }

  async exportPNG(scale = 2): Promise<string | null> {
    this.syncPaintSnapshots();
    return exportToPng([...this.scene.getVisibleElements()], this.files, { scale });
  }

  exportSVG(): string | null {
    this.syncPaintSnapshots();
    return exportToSvg([...this.scene.getVisibleElements()], this.files);
  }

  /** Fit all content in the viewport (Shift+1). */
  zoomToFit(): void {
    const bounds = exportBoundsOf([...this.scene.getVisibleElements()]);
    if (!bounds) return;
    const zoom = Math.min(
      this.host.clientWidth / bounds.width,
      this.host.clientHeight / bounds.height,
      1.5,
    );
    this.viewport.setZoom(Math.max(0.1, zoom * 0.95), [0, 0]);
    this.viewport.scrollX =
      bounds.minX - (this.host.clientWidth / this.viewport.zoom - bounds.width) / 2;
    this.viewport.scrollY =
      bounds.minY - (this.host.clientHeight / this.viewport.zoom - bounds.height) / 2;
    this.viewport.panBy(0.0001, 0); // notify listeners
  }

  copySelection(): string | null {
    const selected = this.getSelectedElements();
    if (selected.length === 0) return null;
    return encodeClipboard(selected, this.files);
  }

  /** Paste a previously copied payload; returns true when handled. */
  pasteClipboard(payload: string): boolean {
    const decoded = decodeClipboard(payload);
    if (!decoded) return false;
    this.history.startBatch();
    for (const [fileId, file] of Object.entries(decoded.files)) {
      if (!this.files.has(fileId)) this.files.set(fileId, file);
    }
    for (const element of decoded.elements) {
      this.scene.add({ ...element, index: this.scene.nextIndex() });
    }
    this.history.commitBatch();
    this.selection.set(decoded.elements.map((el) => el.id));
    return true;
  }

  private restoreFromStorage(): boolean {
    if (!this.persistenceKey) return false;
    try {
      const raw = localStorage.getItem(this.persistenceKey);
      if (!raw) return false;
      const doc = migrateDocument(JSON.parse(raw));
      loadDocumentIntoScene(this.scene, doc);
      for (const [fileId, file] of Object.entries(doc.files)) {
        this.files.set(fileId, file);
      }
      this.restorePaintSnapshots();
      this.gridEnabled = doc.appState.gridEnabled;
      return true;
    } catch {
      return false;
    }
  }

  private scheduleAutosave(): void {
    if (!this.persistenceKey) return;
    if (this.autosaveTimer) clearTimeout(this.autosaveTimer);
    const overdue = Date.now() - this.lastAutosave > AUTOSAVE_MAX_INTERVAL_MS;
    this.autosaveTimer = setTimeout(() => this.autosaveNow(), overdue ? 0 : AUTOSAVE_DEBOUNCE_MS);
  }

  private autosaveNow(): void {
    if (!this.persistenceKey) return;
    this.lastAutosave = Date.now();
    try {
      localStorage.setItem(this.persistenceKey, JSON.stringify(this.toDocument()));
    } catch {
      // Quota exceeded etc. — keep working, autosave is best-effort.
    }
  }

  // ───────────────────────────────────────────────────────────────

  /** Insert an image element (from paste/drop/picker) centered in the view. */
  insertImage(dataURL: string, mimeType: string): void {
    const image = new Image();
    image.onload = () => {
      const fileId = newFileId();
      this.files.set(fileId, { mimeType, dataURL, created: Date.now() });
      // Fit within ~60% of the viewport, centered.
      const viewW = this.host.clientWidth / this.viewport.zoom;
      const viewH = this.host.clientHeight / this.viewport.zoom;
      const scale = Math.min(
        1,
        (viewW * 0.6) / image.naturalWidth,
        (viewH * 0.6) / image.naturalHeight,
      );
      const width = image.naturalWidth * scale;
      const height = image.naturalHeight * scale;
      const center = this.viewport.screenToScene([
        this.host.clientWidth / 2,
        this.host.clientHeight / 2,
      ]);
      const element = createImage({
        x: center[0] - width / 2,
        y: center[1] - height / 2,
        width,
        height,
        fileId,
        index: this.scene.nextIndex(),
      });
      this.history.startBatch();
      this.scene.add(element);
      this.history.commitBatch();
      this.selection.set([element.id]);
      this.setTool('select');
    };
    image.src = dataURL;
  }

  // ── Text editing ────────────────────────────────────────────────

  /** Open the editor for existing text at `point`, or create new text there. */
  beginTextEditAt(point: [number, number]): void {
    const elements = this.scene.getVisibleElements();
    for (let i = elements.length - 1; i >= 0; i--) {
      const el = elements[i];
      if (el?.type === 'text' && hitTest(el, point, 5 / this.viewport.zoom)) {
        this.beginTextEdit(el.id);
        return;
      }
    }
    this.history.startBatch();
    const text = createText({
      x: point[0],
      y: point[1] - (DEFAULT_FONT_SIZE * DEFAULT_LINE_HEIGHT) / 2,
      text: '',
      index: this.scene.nextIndex(),
      styles: this.toolContext.stickyStyles,
    });
    this.scene.add(text);
    this.editingTextId = text.id;
    this.selection.clear();
    this.renderer.markDirty('static');
    this.invalidateState();
  }

  /** Edit an existing text element. */
  beginTextEdit(id: string): void {
    const el = this.scene.get(id);
    if (!el || el.type !== 'text') return;
    this.history.startBatch();
    this.editingTextId = id;
    this.selection.clear();
    this.renderer.markDirty('static');
    this.invalidateState();
  }

  /** Live update while typing (inside the open batch). */
  updateEditingText(value: string): void {
    const id = this.editingTextId;
    const el = id ? this.scene.get(id) : undefined;
    if (!id || !el || el.type !== 'text') return;
    if (el.containerId) {
      this.scene.mutate(id, { originalText: value });
      layoutContainerText(this.scene, el.containerId, this.measurer);
    } else {
      const metrics = this.measurer.measureBlock(value || ' ', {
        fontSize: el.fontSize,
        fontFamily: el.fontFamily,
        lineHeight: el.lineHeight,
      });
      this.scene.mutate(id, {
        text: value,
        originalText: value,
        width: metrics.width,
        height: metrics.height,
      });
    }
  }

  /** Close the editor; empty text reverts the whole edit (incl. creation). */
  commitTextEdit(): void {
    const id = this.editingTextId;
    this.editingTextId = null;
    const el = id ? this.scene.get(id) : undefined;
    if (el && el.type === 'text' && el.originalText.trim() === '') {
      this.history.cancelBatch();
    } else {
      this.history.commitBatch();
      if (el && el.type === 'text') this.selection.set([el.containerId ?? el.id]);
    }
    this.setTool('select');
    this.renderer.markDirty('static');
    this.invalidateState();
  }

  /** Double-click: edit text, add text inside a shape, or create standalone. */
  private handleDoubleClick(point: [number, number]): void {
    if (this.editingTextId) return;
    const tolerance = 10 / this.viewport.zoom;
    // Existing text (standalone or contained)?
    const elements = this.scene.getVisibleElements();
    for (let i = elements.length - 1; i >= 0; i--) {
      const el = elements[i];
      if (el?.type === 'text' && hitTest(el, point, tolerance)) {
        this.beginTextEdit(el.id);
        return;
      }
    }
    // Inside a shape → contained text.
    const shape = findBindableShape(this.scene, point, tolerance);
    if (
      shape &&
      (shape.type === 'rectangle' || shape.type === 'ellipse' || shape.type === 'diamond')
    ) {
      const existing = getBoundText(this.scene, shape);
      if (existing) {
        this.beginTextEdit(existing.id);
        return;
      }
      this.history.startBatch();
      const text = createText({
        x: shape.x,
        y: shape.y,
        text: '',
        containerId: shape.id,
        index: this.scene.nextIndex(),
        styles: this.toolContext.stickyStyles,
      });
      this.scene.add(text);
      this.scene.mutate(shape.id, {
        boundElements: [...(shape.boundElements ?? []), { id: text.id, type: 'text' }],
      });
      layoutContainerText(this.scene, shape.id, this.measurer);
      this.editingTextId = text.id;
      this.selection.clear();
      this.renderer.markDirty('static');
      this.invalidateState();
      return;
    }
    // Empty canvas → standalone text.
    this.beginTextEditAt(point);
  }

  // ────────────────────────────────────────────────────────────────

  /** Apply style props to the selection (batched) and remember them as sticky. */
  applyStyle(patch: Partial<StyleProps>): void {
    Object.assign(this.toolContext.stickyStyles, patch);
    if (this.selection.size > 0) {
      this.history.startBatch();
      for (const id of this.selection.selectedIds) {
        const el = this.scene.get(id);
        if (!el || el.locked) continue;
        // `brush` only exists on freedraw elements — never stamp it elsewhere.
        if ('brush' in patch && el.type !== 'freedraw') {
          const { brush, ...rest } = patch;
          if (Object.keys(rest).length > 0) this.scene.mutate(id, rest);
        } else {
          this.scene.mutate(id, patch);
        }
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

  // ── Painting ────────────────────────────────────────────────────

  /** Active layer if alive, else newest layer, else a fresh viewport-sized one. */
  ensureActivePaintLayer(): Element | null {
    const active = this.activePaintLayerId ? this.scene.get(this.activePaintLayerId) : undefined;
    if (active && active.type === 'paintlayer' && !active.isDeleted && !active.hidden) {
      return active;
    }
    const layers = this.scene
      .getVisibleElements()
      .filter((el) => el.type === 'paintlayer' && !el.hidden);
    const newest = layers[layers.length - 1];
    if (newest) {
      this.activePaintLayerId = newest.id;
      this.invalidateState();
      return newest;
    }
    return this.addPaintLayer();
  }

  /** New paint layer covering the current viewport, on top, active. */
  addPaintLayer(): Element {
    const rect = this.viewport.getVisibleSceneRect(this.host.clientWidth, this.host.clientHeight);
    const count = this.scene.getVisibleElements().filter((el) => el.type === 'paintlayer').length;
    const layer = createPaintLayer({
      x: rect.minX,
      y: rect.minY,
      width: rect.maxX - rect.minX,
      height: rect.maxY - rect.minY,
      name: `Layer ${count + 1}`,
      index: this.scene.nextIndex(),
    });
    this.history.startBatch();
    this.scene.add(layer);
    this.history.commitBatch();
    this.activePaintLayerId = layer.id;
    this.invalidateState();
    return layer;
  }

  setActivePaintLayer(id: string): void {
    this.activePaintLayerId = id;
    this.invalidateState();
  }

  setPaintSymmetry(symmetry: Symmetry): void {
    this.paintSymmetry = symmetry;
    this.invalidateState();
  }

  setPaintEraseMode(erase: boolean): void {
    this.paintEraseMode = erase;
    this.invalidateState();
  }

  setLayerHidden(id: string, hidden: boolean): void {
    this.history.startBatch();
    this.scene.mutate(id, { hidden });
    this.history.commitBatch();
    this.renderer.markDirty('static');
  }

  setLayerBlendMode(id: string, blendMode: BlendMode): void {
    this.history.startBatch();
    this.scene.mutate(id, { blendMode });
    this.history.commitBatch();
    this.renderer.markDirty('static');
  }

  private applyRasterSnapshot(layerId: string, snapshot: string | null): void {
    const element = this.scene.get(layerId);
    if (!element || element.type !== 'paintlayer') return;
    if (snapshot === null) {
      const backing = this.rasterStore.acquire(element);
      backing.ctx.clearRect(0, 0, backing.canvas.width, backing.canvas.height);
      this.renderer.markDirty('static');
      return;
    }
    this.rasterStore.restore(layerId, element, snapshot);
  }

  /** Flush layer pixels into the files map so save/export include them. */
  private syncPaintSnapshots(): void {
    this.scene.applySilently(() => {
      for (const element of this.scene.getVisibleElements()) {
        if (element.type !== 'paintlayer') continue;
        const snapshot = this.rasterStore.snapshot(element.id);
        if (!snapshot) continue;
        const fileId = element.fileId ?? newFileId();
        this.files.set(fileId, { mimeType: 'image/png', dataURL: snapshot, created: Date.now() });
        if (element.fileId !== fileId) this.scene.mutate(element.id, { fileId });
      }
    });
  }

  /** Load layer pixels back from the files map after a document load. */
  private restorePaintSnapshots(): void {
    for (const element of this.scene.getVisibleElements()) {
      if (element.type !== 'paintlayer' || !element.fileId) continue;
      const file = this.files.get(element.fileId);
      if (file) this.rasterStore.restore(element.id, element, file.dataURL);
    }
  }

  // ── Collaboration ───────────────────────────────────────────────

  /** Join a shared document: local edits sync out, remote edits stream in. */
  attachSync(doc: YDoc): void {
    const bridge = new SyncBridge(this.scene, doc);
    this.scene.setRecorder(new RecorderFanout(this.history, bridge));
  }

  /** Remote collaborator cursors, drawn on the overlay. */
  setRemoteCursors(cursors: readonly RemoteCursor[]): void {
    this.remoteCursors = cursors;
    this.renderer.markDirty('overlay');
  }

  setQuickShapeEnabled(enabled: boolean): void {
    if (enabled === this.quickShapeOn) return;
    this.quickShapeOn = enabled;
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
        editingTextId: this.editingTextId,
        quickShapeEnabled: this.quickShapeOn,
        paintLayers: this.scene
          .getVisibleElements()
          .filter((el) => el.type === 'paintlayer')
          .map((el) =>
            el.type === 'paintlayer'
              ? {
                  id: el.id,
                  name: el.name,
                  hidden: el.hidden,
                  blendMode: el.blendMode,
                  opacity: el.opacity,
                }
              : { id: el.id, name: '', hidden: false, blendMode: 'normal' as const, opacity: 100 },
          ),
        activePaintLayerId: this.activePaintLayerId,
        paintSymmetry: this.paintSymmetry,
        paintEraseMode: this.paintEraseMode,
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
      'brush',
    ];
    const summary = {} as Record<keyof StyleProps, unknown>;
    if (selected.length === 0) {
      // No selection: the panel edits sticky styles for the next element.
      const sticky = this.toolContext.stickyStyles as Record<string, unknown>;
      const defaults = { ...DEFAULT_ELEMENT_STYLES, brush: 'ink' } as Record<string, unknown>;
      for (const key of keys) summary[key] = sticky[key] ?? defaults[key];
      return summary as StyleSummary;
    }
    for (const key of keys) {
      const read = (el: Element) => (el as Record<string, unknown>)[key];
      const first = selected[0] ? read(selected[0]) : undefined;
      summary[key] = selected.every((el) => read(el) === first) ? first : 'mixed';
    }
    return summary as StyleSummary;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  destroy(): void {
    if (this.autosaveTimer) {
      clearTimeout(this.autosaveTimer);
      this.autosaveNow();
    }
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
    if (e.shiftKey && e.code === 'Digit1') {
      this.zoomToFit();
      return true;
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
