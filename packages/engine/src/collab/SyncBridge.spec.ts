import { createRectangle } from '@whiteboard/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { History } from '../history/History';
import { Scene } from '../scene/Scene';
import { RecorderFanout, SyncBridge } from './SyncBridge';

/** Two scenes whose docs relay updates to each other (in-memory "network"). */
function pair() {
  const sceneA = new Scene();
  const sceneB = new Scene();
  const docA = new Y.Doc();
  const docB = new Y.Doc();
  docA.on('update', (update: Uint8Array, origin: unknown) => {
    if (origin !== 'relay') Y.applyUpdate(docB, update, 'relay');
  });
  docB.on('update', (update: Uint8Array, origin: unknown) => {
    if (origin !== 'relay') Y.applyUpdate(docA, update, 'relay');
  });
  const historyA = new History(sceneA);
  const historyB = new History(sceneB);
  const bridgeA = new SyncBridge(sceneA, docA);
  const bridgeB = new SyncBridge(sceneB, docB);
  sceneA.setRecorder(new RecorderFanout(historyA, bridgeA));
  sceneB.setRecorder(new RecorderFanout(historyB, bridgeB));
  return { sceneA, sceneB, historyA, historyB, bridgeA, bridgeB };
}

describe('SyncBridge', () => {
  it('an element added on A appears on B deep-equal', () => {
    const { sceneA, sceneB } = pair();
    const el = createRectangle({ x: 10, y: 20, width: 100, height: 50 });
    sceneA.add(el);
    expect(sceneB.get(el.id)).toEqual(el);
  });

  it('mutations sync both directions', () => {
    const { sceneA, sceneB } = pair();
    const el = createRectangle({ x: 0, y: 0, width: 10, height: 10 });
    sceneA.add(el);
    sceneB.mutate(el.id, { x: 99 });
    expect(sceneA.get(el.id)?.x).toBe(99);
    sceneA.mutate(el.id, { strokeColor: '#e03131' });
    expect(sceneB.get(el.id)?.strokeColor).toBe('#e03131');
  });

  it('tombstone deletion syncs', () => {
    const { sceneA, sceneB } = pair();
    const el = createRectangle({ x: 0, y: 0, width: 10, height: 10 });
    sceneA.add(el);
    sceneA.mutate(el.id, { isDeleted: true });
    expect(sceneB.getVisibleElements()).toHaveLength(0);
  });

  it('remote changes NEVER enter the local undo history (per-user undo)', () => {
    const { sceneA, sceneB, historyB } = pair();
    const el = createRectangle({ x: 0, y: 0, width: 10, height: 10 });
    sceneA.add(el);
    sceneA.mutate(el.id, { x: 50 });
    expect(historyB.depth).toBe(0); // B never did anything

    // B's own action IS undoable and undoing it doesn't touch A's element.
    const own = createRectangle({ x: 200, y: 0, width: 10, height: 10 });
    sceneB.add(own);
    expect(historyB.depth).toBe(1);
    historyB.undo();
    expect(sceneB.get(own.id)).toBeUndefined();
    expect(sceneB.get(el.id)?.x).toBe(50); // A's work untouched
    expect(sceneA.get(own.id)).toBeUndefined(); // undo synced out
  });

  it('does not echo (stable versions after settling)', () => {
    const { sceneA, sceneB } = pair();
    const el = createRectangle({ x: 0, y: 0, width: 10, height: 10 });
    sceneA.add(el);
    const versionA = sceneA.get(el.id)?.version;
    const versionB = sceneB.get(el.id)?.version;
    expect(versionA).toBe(versionB);
  });

  it('bootstrap seeds an empty room from local content', () => {
    const scene = new Scene();
    const seeded = createRectangle({ x: 1, y: 1, width: 5, height: 5 });
    scene.add(seeded); // added BEFORE the bridge exists
    const doc = new Y.Doc();
    const bridge = new SyncBridge(scene, doc);
    void bridge;
    expect(doc.getMap('elements').get(seeded.id)).toEqual(seeded);
  });

  it('bootstrap pulls existing room content into a fresh scene', () => {
    const doc = new Y.Doc();
    const el = createRectangle({ x: 7, y: 7, width: 5, height: 5 });
    doc.getMap('elements').set(el.id, el);
    const scene = new Scene();
    const bridge = new SyncBridge(scene, doc);
    void bridge;
    expect(scene.get(el.id)).toEqual(el);
  });
});
