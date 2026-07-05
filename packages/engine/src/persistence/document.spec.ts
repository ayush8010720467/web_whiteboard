import { createPaintLayer, createRectangle, createText } from '@whiteboard/schema';
import { describe, expect, it } from 'vitest';
import { Scene } from '../scene/Scene';
import { loadDocumentIntoScene, sceneToDocument } from './document';

describe('scene ⇄ document', () => {
  it('paint layer snapshots are included in document files', () => {
    const scene = new Scene();
    const layer = { ...createPaintLayer({ x: 0, y: 0, width: 10, height: 10 }), fileId: 'snap' };
    scene.add(layer);
    const files = new Map([
      ['snap', { mimeType: 'image/png', dataURL: 'data:image/png;base64,AA==', created: 1 }],
    ]);
    const doc = sceneToDocument(scene, files, { viewBackgroundColor: '#fff', gridEnabled: true });
    expect(Object.keys(doc.files)).toEqual(['snap']);
  });

  it('round-trips elements deep-equal (tombstones stripped)', () => {
    const scene = new Scene();
    const a = createRectangle({ x: 0, y: 0, width: 10, height: 10, index: scene.nextIndex() });
    scene.add(a);
    const b = createText({ x: 5, y: 5, text: 'hi', index: scene.nextIndex() });
    scene.add(b);
    const deleted = createRectangle({ x: 9, y: 9, width: 1, height: 1, index: scene.nextIndex() });
    scene.add(deleted);
    scene.mutate(deleted.id, { isDeleted: true });

    const doc = sceneToDocument(scene, new Map(), {
      viewBackgroundColor: '#ffffff',
      gridEnabled: true,
    });
    expect(doc.elements).toHaveLength(2);

    const restored = new Scene();
    loadDocumentIntoScene(restored, doc);
    expect(restored.getVisibleElements().map((e) => e.id)).toEqual([a.id, b.id]);
    expect(restored.get(a.id)).toEqual(scene.get(a.id));
  });

  it('includes referenced files and drops orphans', () => {
    const scene = new Scene();
    const files = new Map([
      ['used', { mimeType: 'image/png', dataURL: 'data:image/png;base64,AA==', created: 1 }],
      ['orphan', { mimeType: 'image/png', dataURL: 'data:image/png;base64,BB==', created: 2 }],
    ]);
    scene.add({
      ...createRectangle({ x: 0, y: 0, width: 4, height: 4 }),
      // biome-ignore lint/suspicious/noExplicitAny: forging an image element for the test
    } as any);
    const image = {
      ...createRectangle({ x: 0, y: 0, width: 4, height: 4, index: scene.nextIndex() }),
      type: 'image' as const,
      fileId: 'used',
      status: 'saved' as const,
    };
    // biome-ignore lint/suspicious/noExplicitAny: constructed literal matches ImageElement
    scene.add(image as any);

    const doc = sceneToDocument(scene, files, {
      viewBackgroundColor: '#fff',
      gridEnabled: false,
    });
    expect(Object.keys(doc.files)).toEqual(['used']);
  });

  it('loading replaces existing scene content', () => {
    const scene = new Scene();
    scene.add(createRectangle({ x: 0, y: 0, width: 10, height: 10 }));
    const empty = sceneToDocument(new Scene(), new Map(), {
      viewBackgroundColor: '#fff',
      gridEnabled: true,
    });
    loadDocumentIntoScene(scene, empty);
    expect(scene.getVisibleElements()).toHaveLength(0);
  });
});
