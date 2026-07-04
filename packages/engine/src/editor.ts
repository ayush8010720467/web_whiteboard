import { DEFAULT_ELEMENT_STYLES, type Element } from '@whiteboard/schema';
import { InputManager } from './input/InputManager';
import { PanTool } from './input/tools/PanTool';
import { ShapeTool } from './input/tools/ShapeTool';
import type { Tool, ToolContext } from './input/tools/Tool';
import { Renderer } from './render/Renderer';
import { Viewport } from './render/viewport';
import { Scene } from './scene/Scene';

export type ToolId = 'pan' | 'rectangle';

export interface EditorStateSnapshot {
  activeTool: ToolId;
  zoom: number;
  elementCount: number;
  gridEnabled: boolean;
}

export interface EditorOptions {
  initialElements?: readonly Element[];
}

const KEY_TO_TOOL: Record<string, ToolId> = {
  h: 'pan',
  r: 'rectangle',
  '2': 'rectangle',
};

/**
 * Public engine facade. React (and later MCP) talk to this object only:
 * method calls in, `subscribe`/`getState` out.
 */
export class Editor {
  readonly scene = new Scene();
  readonly viewport = new Viewport();

  private tools: Record<ToolId, Tool> = {
    pan: new PanTool(),
    rectangle: new ShapeTool('rectangle'),
  };
  private activeToolId: ToolId = 'rectangle';
  private draft: readonly Element[] | null = null;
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
    for (const element of options.initialElements ?? []) {
      this.scene.add(element);
    }
    this.renderer = new Renderer(host, this.scene, this.viewport, {
      getDraft: () => this.draft,
      isGridEnabled: () => this.gridEnabled,
      gridSize: () => 20,
    });
    this.toolContext = {
      scene: this.scene,
      viewport: this.viewport,
      stickyStyles: { ...DEFAULT_ELEMENT_STYLES },
      setDraft: (elements) => {
        this.draft = elements;
        this.renderer.markDirty('interactive');
      },
      commitElement: (element) => this.scene.add(element),
      requestRender: () => this.renderer.markDirty('interactive'),
    };
    this.input = new InputManager(host, this.viewport, {
      getActiveTool: () => this.tools[this.activeToolId],
      getToolContext: () => this.toolContext,
      onShortcut: (key) => {
        const tool = KEY_TO_TOOL[key];
        if (!tool) return false;
        this.setTool(tool);
        return true;
      },
    });
    this.disposers.push(
      this.scene.onChange(() => this.invalidateState()),
      this.viewport.onChange(() => this.invalidateState()),
    );
  }

  setTool(id: ToolId): void {
    if (id === this.activeToolId) return;
    this.tools[this.activeToolId].onCancel(this.toolContext);
    this.activeToolId = id;
    this.input.updateCursor();
    this.invalidateState();
  }

  setGridEnabled(enabled: boolean): void {
    if (enabled === this.gridEnabled) return;
    this.gridEnabled = enabled;
    this.renderer.markDirty('static');
    this.invalidateState();
  }

  zoomBy(factor: number): void {
    const host = this.hostCenter();
    this.viewport.zoomAt(host, factor);
  }

  resetZoom(): void {
    this.viewport.setZoom(1, this.hostCenter());
  }

  getState(): EditorStateSnapshot {
    if (!this.snapshot) {
      this.snapshot = {
        activeTool: this.activeToolId,
        zoom: this.viewport.zoom,
        elementCount: this.scene.getVisibleElements().length,
        gridEnabled: this.gridEnabled,
      };
    }
    return this.snapshot;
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

  /** Zoom buttons anchor at the center of the visible canvas. */
  private hostCenter(): [number, number] {
    return [this.host.clientWidth / 2, this.host.clientHeight / 2];
  }

  private invalidateState(): void {
    this.snapshot = null;
    for (const listener of this.listeners) listener();
  }
}
