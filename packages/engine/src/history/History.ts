import type { Element } from '@whiteboard/schema';
import type { Scene, SceneRecorder } from '../scene/Scene';
import { invert, type Operation } from './operations';

interface Batch {
  ops: Operation[];
}

const MAX_BATCHES = 500;

/**
 * Operation-based undo/redo. The Scene reports every mutation through the
 * recorder interface; gestures batch their ops (`startBatch`/`commitBatch`)
 * so one drag = one undo step. Mutations outside an explicit batch become
 * single-op batches. Applying undo/redo suspends recording (no echo).
 */
export class History implements SceneRecorder {
  private undoStack: Batch[] = [];
  private redoStack: Batch[] = [];
  private activeBatch: Batch | null = null;
  private suspended = false;
  /** Applies a raster snapshot to a paint layer (set by the Editor). */
  rasterApplier: ((layerId: string, snapshot: string | null) => void) | null = null;

  /** Record a completed paint stroke (its own batch unless one is open). */
  recordRaster(layerId: string, before: string | null, after: string | null): void {
    this.record({ kind: 'raster', layerId, before, after });
  }

  constructor(private scene: Scene) {
    scene.setRecorder(this);
  }

  get depth(): number {
    return this.undoStack.length;
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  startBatch(): void {
    if (this.activeBatch) this.commitBatch();
    this.activeBatch = { ops: [] };
  }

  commitBatch(): void {
    const batch = this.activeBatch;
    this.activeBatch = null;
    if (!batch || batch.ops.length === 0) return;
    this.pushUndo(batch);
    this.redoStack = [];
  }

  /** Forget everything (e.g. after loading initial document content). */
  clear(): void {
    this.undoStack = [];
    this.redoStack = [];
    this.activeBatch = null;
  }

  /** Escape mid-gesture: revert the active batch's ops and discard it. */
  cancelBatch(): void {
    const batch = this.activeBatch;
    this.activeBatch = null;
    if (!batch || batch.ops.length === 0) return;
    this.applyOps(batch.ops.map(invert).reverse());
  }

  undo(): void {
    const batch = this.undoStack.pop();
    if (!batch) return;
    this.applyOps(batch.ops.map(invert).reverse());
    this.redoStack.push(batch);
  }

  redo(): void {
    const batch = this.redoStack.pop();
    if (!batch) return;
    this.applyOps(batch.ops);
    this.undoStack.push(batch);
  }

  // ── SceneRecorder ──────────────────────────────────────────────

  recordAdd(element: Element): void {
    this.record({ kind: 'add', element });
  }

  recordRemove(element: Element): void {
    this.record({ kind: 'remove', element });
  }

  recordUpdate(id: string, before: Partial<Element>, after: Partial<Element>): void {
    if (this.suspended) return;
    const batch = this.activeBatch;
    if (batch) {
      // Coalesce: successive updates to the same element merge into one op —
      // keep the earliest `before`, extend `after`.
      const last = batch.ops[batch.ops.length - 1];
      if (last && last.kind === 'update' && last.id === id) {
        // Same-element patches always share the element's concrete type — the
        // spread of two Partials of a 9-member union defeats TS, not us.
        last.after = { ...last.after, ...after } as Partial<Element>;
        for (const key of Object.keys(before) as (keyof Element)[]) {
          if (!(key in last.before)) {
            (last.before as Record<string, unknown>)[key] = before[key];
          }
        }
        return;
      }
    }
    this.record({ kind: 'update', id, before, after });
  }

  // ───────────────────────────────────────────────────────────────

  private record(op: Operation): void {
    if (this.suspended) return;
    if (this.activeBatch) {
      this.activeBatch.ops.push(op);
      return;
    }
    this.pushUndo({ ops: [op] });
    this.redoStack = [];
  }

  private pushUndo(batch: Batch): void {
    this.undoStack.push(batch);
    if (this.undoStack.length > MAX_BATCHES) this.undoStack.shift();
  }

  private applyOps(ops: readonly Operation[]): void {
    this.suspended = true;
    try {
      for (const op of ops) {
        switch (op.kind) {
          case 'add':
            this.scene.add(op.element);
            break;
          case 'remove':
            this.scene.remove(op.element.id);
            break;
          case 'update':
            this.scene.mutate(op.id, op.after);
            break;
          case 'raster':
            this.rasterApplier?.(op.layerId, op.after);
            break;
        }
      }
    } finally {
      this.suspended = false;
    }
  }
}
