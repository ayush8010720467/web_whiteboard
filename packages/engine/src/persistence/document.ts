import {
  type AppState,
  type BinaryFileData,
  createDocument,
  type WhiteboardDocument,
} from '@whiteboard/schema';
import type { Scene } from '../scene/Scene';

/** Serialize a scene to the .whiteboard document (tombstones + orphan files dropped). */
export function sceneToDocument(
  scene: Scene,
  files: ReadonlyMap<string, BinaryFileData>,
  appState: AppState,
): WhiteboardDocument {
  const elements = [...scene.getVisibleElements()];
  const referencedFiles: Record<string, BinaryFileData> = {};
  for (const element of elements) {
    // Images and paint-layer snapshots both keep binaries in the files map.
    const fileId =
      element.type === 'image'
        ? element.fileId
        : element.type === 'paintlayer'
          ? element.fileId
          : null;
    if (!fileId) continue;
    const file = files.get(fileId);
    if (file) referencedFiles[fileId] = file;
  }
  return createDocument({ elements, appState, files: referencedFiles });
}

/** Replace scene content with a document's elements (recorder suspended). */
export function loadDocumentIntoScene(scene: Scene, doc: WhiteboardDocument): void {
  scene.replaceAll(doc.elements);
}
