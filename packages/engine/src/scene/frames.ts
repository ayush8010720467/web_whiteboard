import type { Element } from '@whiteboard/schema';
import type { Scene } from './Scene';

/**
 * Frame membership is child-side (`element.frameId`) and decided by the
 * element's CENTER point — matching the drag-in/drag-out feel of Excalidraw.
 */

export function elementsInFrame(scene: Scene, frameId: string): readonly Element[] {
  return scene.getVisibleElements().filter((el) => el.frameId === frameId);
}

/** Re-evaluate which frame (if any) contains `elementId` after it moved. */
export function updateFrameMembership(scene: Scene, elementId: string): void {
  const element = scene.get(elementId);
  if (!element || element.type === 'frame') return;

  const cx = element.x + element.width / 2;
  const cy = element.y + element.height / 2;

  let target: string | null = null;
  const elements = scene.getVisibleElements();
  for (let i = elements.length - 1; i >= 0; i--) {
    const frame = elements[i];
    if (!frame || frame.type !== 'frame') continue;
    if (
      cx >= frame.x &&
      cx <= frame.x + frame.width &&
      cy >= frame.y &&
      cy <= frame.y + frame.height
    ) {
      target = frame.id;
      break;
    }
  }
  if (element.frameId !== target) {
    scene.mutate(elementId, { frameId: target });
  }
}
