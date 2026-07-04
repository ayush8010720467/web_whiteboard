import type { Point } from '../geometry/math';
import type { Viewport } from '../render/viewport';
import type { EnginePointerEvent, Tool, ToolContext } from './tools/Tool';

const ZOOM_WHEEL_SENSITIVITY = 0.01;

export interface InputCallbacks {
  getActiveTool(): Tool;
  getToolContext(): ToolContext;
  onShortcut?(key: string, e: KeyboardEvent): boolean;
  onDoubleClick?(e: EnginePointerEvent): void;
  /** First crack at Escape (e.g. commit an open text editor). True = handled. */
  onEscape?(): boolean;
  /** Returns the payload to put on the clipboard, or null to let the event pass. */
  onCopy?(): string | null;
  /** Handle pasted text/files; return true when consumed. */
  onPaste?(text: string | null, files: readonly File[]): boolean;
  onCut?(): string | null;
}

/**
 * Normalizes DOM pointer/wheel/keyboard events into engine events and routes
 * them: global overrides (space-pan, middle-drag pan, wheel pan / ctrl-wheel
 * zoom, Escape cancel) run before the active tool sees anything.
 */
export class InputManager {
  private spaceHeld = false;
  private panDrag: Point | null = null;
  private disposers: (() => void)[] = [];

  constructor(
    private host: HTMLElement,
    private viewport: Viewport,
    private callbacks: InputCallbacks,
  ) {
    host.style.touchAction = 'none';
    this.listen(host, 'pointerdown', this.onPointerDown);
    this.listen(host, 'pointermove', this.onPointerMove);
    this.listen(host, 'pointerup', this.onPointerUp);
    this.listen(host, 'pointercancel', this.onPointerUp);
    this.listen(host, 'wheel', this.onWheel, { passive: false });
    this.listen(host, 'dblclick', this.onDoubleClick);
    this.listen(window, 'keydown', this.onKeyDown);
    this.listen(window, 'keyup', this.onKeyUp);
    this.listen(window, 'copy', this.onCopyEvent);
    this.listen(window, 'cut', this.onCutEvent);
    this.listen(window, 'paste', this.onPasteEvent);
    this.updateCursor();
  }

  destroy(): void {
    for (const dispose of this.disposers) dispose();
  }

  updateCursor(): void {
    this.host.style.cursor = this.spaceHeld ? 'grab' : this.callbacks.getActiveTool().cursor;
  }

  private listen<K extends keyof HTMLElementEventMap>(
    target: HTMLElement,
    type: K,
    handler: (e: HTMLElementEventMap[K]) => void,
    options?: AddEventListenerOptions,
  ): void;
  private listen<K extends keyof WindowEventMap>(
    target: Window,
    type: K,
    handler: (e: WindowEventMap[K]) => void,
    options?: AddEventListenerOptions,
  ): void;
  // biome-ignore lint/suspicious/noExplicitAny: two overloads above keep call sites typed
  private listen(target: any, type: string, handler: (e: any) => void, options?: object): void {
    const bound = handler.bind(this);
    target.addEventListener(type, bound, options);
    this.disposers.push(() => target.removeEventListener(type, bound, options));
  }

  private toEngineEvent(e: PointerEvent): EnginePointerEvent {
    const rect = this.host.getBoundingClientRect();
    const screenPoint: Point = [e.clientX - rect.left, e.clientY - rect.top];
    return {
      screenPoint,
      scenePoint: this.viewport.screenToScene(screenPoint),
      pressure: e.pressure,
      buttons: e.buttons,
      pointerType: (e.pointerType || 'mouse') as EnginePointerEvent['pointerType'],
      shiftKey: e.shiftKey,
      altKey: e.altKey,
      ctrlOrMeta: e.ctrlKey || e.metaKey,
    };
  }

  private onPointerDown(e: PointerEvent): void {
    this.host.setPointerCapture(e.pointerId);
    const engineEvent = this.toEngineEvent(e);
    if (this.spaceHeld || e.button === 1) {
      this.panDrag = engineEvent.screenPoint;
      this.host.style.cursor = 'grabbing';
      return;
    }
    if (e.button !== 0) return;
    this.callbacks.getActiveTool().onPointerDown(engineEvent, this.callbacks.getToolContext());
  }

  private onPointerMove(e: PointerEvent): void {
    const engineEvent = this.toEngineEvent(e);
    if (this.panDrag) {
      this.viewport.panBy(
        engineEvent.screenPoint[0] - this.panDrag[0],
        engineEvent.screenPoint[1] - this.panDrag[1],
      );
      this.panDrag = engineEvent.screenPoint;
      return;
    }
    this.callbacks.getActiveTool().onPointerMove(engineEvent, this.callbacks.getToolContext());
  }

  private onPointerUp(e: PointerEvent): void {
    if (this.host.hasPointerCapture(e.pointerId)) this.host.releasePointerCapture(e.pointerId);
    if (this.panDrag) {
      this.panDrag = null;
      this.updateCursor();
      return;
    }
    this.callbacks
      .getActiveTool()
      .onPointerUp(this.toEngineEvent(e), this.callbacks.getToolContext());
  }

  private onDoubleClick(e: MouseEvent): void {
    const rect = this.host.getBoundingClientRect();
    const screenPoint: Point = [e.clientX - rect.left, e.clientY - rect.top];
    this.callbacks.onDoubleClick?.({
      screenPoint,
      scenePoint: this.viewport.screenToScene(screenPoint),
      pressure: 0,
      buttons: 0,
      pointerType: 'mouse',
      shiftKey: e.shiftKey,
      altKey: e.altKey,
      ctrlOrMeta: e.ctrlKey || e.metaKey,
    });
  }

  private onWheel(e: WheelEvent): void {
    e.preventDefault();
    const rect = this.host.getBoundingClientRect();
    const anchor: Point = [e.clientX - rect.left, e.clientY - rect.top];
    if (e.ctrlKey || e.metaKey) {
      this.viewport.zoomAt(anchor, Math.exp(-e.deltaY * ZOOM_WHEEL_SENSITIVITY));
    } else {
      this.viewport.panBy(-e.deltaX, -e.deltaY);
    }
  }

  private isTypingTarget(e: KeyboardEvent): boolean {
    const target = e.target as HTMLElement | null;
    return (
      !!target && (target.isContentEditable || /^(input|textarea|select)$/i.test(target.tagName))
    );
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (this.isTypingTarget(e)) return;
    if (e.code === 'Space' && !e.repeat) {
      this.spaceHeld = true;
      this.updateCursor();
      e.preventDefault();
      return;
    }
    if (e.key === 'Escape') {
      if (this.callbacks.onEscape?.()) return;
      this.callbacks.getActiveTool().onCancel(this.callbacks.getToolContext());
      return;
    }
    this.callbacks.onShortcut?.(e.key.toLowerCase(), e);
  }

  private onCopyEvent(e: ClipboardEvent): void {
    if (this.isTypingTarget(e as unknown as KeyboardEvent)) return;
    const payload = this.callbacks.onCopy?.();
    if (payload) {
      e.clipboardData?.setData('text/plain', payload);
      e.preventDefault();
    }
  }

  private onCutEvent(e: ClipboardEvent): void {
    if (this.isTypingTarget(e as unknown as KeyboardEvent)) return;
    const payload = this.callbacks.onCut?.();
    if (payload) {
      e.clipboardData?.setData('text/plain', payload);
      e.preventDefault();
    }
  }

  private onPasteEvent(e: ClipboardEvent): void {
    if (this.isTypingTarget(e as unknown as KeyboardEvent)) return;
    const text = e.clipboardData?.getData('text/plain') ?? null;
    const files = e.clipboardData ? Array.from(e.clipboardData.files) : [];
    if (this.callbacks.onPaste?.(text, files)) {
      e.preventDefault();
    }
  }

  private onKeyUp(e: KeyboardEvent): void {
    if (e.code === 'Space') {
      this.spaceHeld = false;
      this.panDrag = null;
      this.updateCursor();
    }
  }
}
