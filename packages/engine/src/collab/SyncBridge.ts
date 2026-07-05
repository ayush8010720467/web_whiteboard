import { type Element, ElementSchema } from '@whiteboard/schema';
import type * as Y from 'yjs';
import type { Scene, SceneRecorder } from '../scene/Scene';

/** Fan a scene's mutations out to several recorders (history + sync). */
export class RecorderFanout implements SceneRecorder {
  private recorders: SceneRecorder[];

  constructor(...recorders: SceneRecorder[]) {
    this.recorders = recorders;
  }

  recordAdd(element: Element): void {
    for (const r of this.recorders) r.recordAdd(element);
  }

  recordRemove(element: Element): void {
    for (const r of this.recorders) r.recordRemove(element);
  }

  recordUpdate(id: string, before: Partial<Element>, after: Partial<Element>): void {
    for (const r of this.recorders) r.recordUpdate(id, before, after);
  }
}

/**
 * Two-way bridge between a Scene and a Yjs document.
 *
 * Granularity is whole-element last-writer-wins (one Y.Map entry per element
 * id) — the Excalidraw model, which merges cleanly because elements carry
 * version/versionNonce and z-order is a per-element fractional index.
 *
 * Local mutations arrive via the SceneRecorder interface (wired through
 * RecorderFanout so History still sees them); remote changes apply through
 * `scene.applySilently` so they never enter local undo.
 */
export class SyncBridge implements SceneRecorder {
  private yElements: Y.Map<Element>;
  private applyingRemote = false;

  constructor(
    private scene: Scene,
    doc: Y.Doc,
  ) {
    this.yElements = doc.getMap<Element>('elements');
    this.bootstrap();
    this.yElements.observe((event, transaction) => {
      if (transaction.origin === this) return;
      this.applyRemote(event);
    });
  }

  // ── Local → Y ─────────────────────────────────────────────────

  recordAdd(element: Element): void {
    if (this.applyingRemote) return;
    this.transact(() => this.yElements.set(element.id, element));
  }

  recordRemove(element: Element): void {
    if (this.applyingRemote) return;
    this.transact(() => this.yElements.delete(element.id));
  }

  recordUpdate(id: string): void {
    if (this.applyingRemote) return;
    const element = this.scene.get(id);
    if (!element) return;
    this.transact(() => this.yElements.set(id, element));
  }

  // ── Y → Local ─────────────────────────────────────────────────

  private applyRemote(event: Y.YMapEvent<Element>): void {
    this.applyingRemote = true;
    try {
      this.scene.applySilently(() => {
        for (const key of event.keysChanged) {
          const incoming = this.yElements.get(key);
          if (incoming === undefined) {
            this.scene.remove(key);
            continue;
          }
          const parsed = ElementSchema.safeParse(incoming);
          if (!parsed.success) continue; // never let bad remote data corrupt the scene
          this.scene.add(parsed.data); // Map.set semantics: insert or replace
        }
      });
    } finally {
      this.applyingRemote = false;
    }
  }

  /** First contact: seed an empty room, or pull existing room content. */
  private bootstrap(): void {
    const local = this.scene.getVisibleElements();
    if (this.yElements.size === 0) {
      if (local.length > 0) {
        this.transact(() => {
          for (const element of local) {
            this.yElements.set(element.id, element);
          }
        });
      }
      return;
    }
    this.applyingRemote = true;
    try {
      this.scene.applySilently(() => {
        this.yElements.forEach((element, id) => {
          const parsed = ElementSchema.safeParse(element);
          if (parsed.success) this.scene.add(parsed.data);
          void id;
        });
      });
    } finally {
      this.applyingRemote = false;
    }
  }

  private transact(fn: () => void): void {
    this.yElements.doc?.transact(fn, this);
  }
}
