import { type Element, newNonce } from '@whiteboard/schema';

type ChangeListener = () => void;

/**
 * Element store. All mutations flow through `mutate()` — the single choke
 * point that bumps version/versionNonce/updated so history, dirty-rendering
 * and (later) CRDT sync can hang off one code path. Elements are immutable
 * snapshots: a mutation replaces the stored object, never edits it in place.
 */
export class Scene {
  private elements = new Map<string, Element>();
  private sortedCache: Element[] | null = null;
  private listeners = new Set<ChangeListener>();

  add(element: Element): void {
    this.elements.set(element.id, element);
    this.invalidate();
  }

  get(id: string): Element | undefined {
    return this.elements.get(id);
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
    this.invalidate();
    return next;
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
