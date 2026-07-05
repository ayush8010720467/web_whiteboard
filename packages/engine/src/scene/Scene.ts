import { type Element, indexBetween, newNonce } from '@whiteboard/schema';

type ChangeListener = () => void;

/** Receives every scene mutation — implemented by History (and later Yjs). */
export interface SceneRecorder {
  recordAdd(element: Element): void;
  recordRemove(element: Element): void;
  recordUpdate(id: string, before: Partial<Element>, after: Partial<Element>): void;
}

/**
 * Element store. All mutations flow through `add`/`mutate`/`remove` — the
 * single choke point that bumps version/versionNonce/updated and reports to
 * the recorder, so history, dirty-rendering and (later) CRDT sync hang off
 * one code path. Elements are immutable snapshots: a mutation replaces the
 * stored object, never edits it in place.
 */
export class Scene {
  private elements = new Map<string, Element>();
  private sortedCache: Element[] | null = null;
  private listeners = new Set<ChangeListener>();
  private recorder: SceneRecorder | null = null;
  private reactor: ((id: string, patch: Partial<Element>) => void) | null = null;

  setRecorder(recorder: SceneRecorder | null): void {
    this.recorder = recorder;
  }

  /**
   * Reactive invariant hook, run synchronously after each mutation INSIDE the
   * same history batch (e.g. re-deriving bound arrow endpoints when a shape
   * moves). The hook must only mutate OTHER elements.
   */
  setReactor(reactor: ((id: string, patch: Partial<Element>) => void) | null): void {
    this.reactor = reactor;
  }

  add(element: Element): void {
    this.elements.set(element.id, element);
    this.recorder?.recordAdd(element);
    this.invalidate();
  }

  /** Hard-remove (undo of an add). UI deletion should tombstone instead. */
  remove(id: string): void {
    const element = this.elements.get(id);
    if (!element) return;
    this.elements.delete(id);
    this.recorder?.recordRemove(element);
    this.invalidate();
  }

  get(id: string): Element | undefined {
    return this.elements.get(id);
  }

  /** Fractional index placing a new element on top of everything. */
  nextIndex(): string {
    const visible = this.getVisibleElements();
    const last = visible[visible.length - 1];
    return indexBetween(last ? last.index : null, null);
  }

  mutate(id: string, patch: Partial<Element>): Element | undefined {
    const prev = this.elements.get(id);
    if (!prev) return undefined;
    const next = {
      ...prev,
      ...patch,
      version: prev.version + 1,
      versionNonce: newNonce(),
      updated: Date.now(),
    } as Element;
    this.elements.set(id, next);
    const before: Partial<Element> = {};
    for (const key of Object.keys(patch) as (keyof Element)[]) {
      (before as Record<string, unknown>)[key] = prev[key];
    }
    this.recorder?.recordUpdate(id, before, patch);
    this.invalidate();
    this.reactor?.(id, patch);
    return next;
  }

  /**
   * Run mutations with recorder AND reactor detached — used when applying
   * REMOTE changes: they must not enter local undo, and reactive invariants
   * were already applied (and synced) on the originating client.
   */
  applySilently(fn: () => void): void {
    const recorder = this.recorder;
    const reactor = this.reactor;
    this.recorder = null;
    this.reactor = null;
    try {
      fn();
    } finally {
      this.recorder = recorder;
      this.reactor = reactor;
    }
  }

  /** Replace all content (document load) — bypasses the recorder. */
  replaceAll(elements: readonly Element[]): void {
    const recorder = this.recorder;
    this.recorder = null;
    this.elements.clear();
    for (const element of elements) {
      this.elements.set(element.id, element);
    }
    this.recorder = recorder;
    this.invalidate();
  }

  /** Non-deleted elements sorted by fractional index (paint order). */
  getVisibleElements(): readonly Element[] {
    if (!this.sortedCache) {
      this.sortedCache = [...this.elements.values()]
        .filter((e) => !e.isDeleted)
        .sort((a, b) => (a.index < b.index ? -1 : a.index > b.index ? 1 : 0));
    }
    return this.sortedCache;
  }

  onChange(listener: ChangeListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private invalidate(): void {
    this.sortedCache = null;
    for (const listener of this.listeners) listener();
  }
}
