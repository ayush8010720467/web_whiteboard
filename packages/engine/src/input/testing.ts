import { DEFAULT_ELEMENT_STYLES } from '@whiteboard/schema';
import { Viewport } from '../render/viewport';
import type { Scene } from '../scene/Scene';
import type { ToolContext } from './tools/Tool';

/** Headless ToolContext for unit-testing tools without a renderer. */
export function createToolContext(scene: Scene): ToolContext {
  return {
    scene,
    viewport: new Viewport(),
    stickyStyles: { ...DEFAULT_ELEMENT_STYLES },
    setDraft: () => {},
    commitElement: (element) => scene.add(element),
    requestRender: () => {},
  };
}
