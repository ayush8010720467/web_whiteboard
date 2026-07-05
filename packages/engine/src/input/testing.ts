import { DEFAULT_ELEMENT_STYLES } from '@whiteboard/schema';
import { History } from '../history/History';
import { RasterLayerStore } from '../raster/RasterLayerStore';
import { Viewport } from '../render/viewport';
import type { Scene } from '../scene/Scene';
import { SelectionManager } from '../selection/SelectionManager';
import type { ToolContext } from './tools/Tool';

/** Headless ToolContext for unit-testing tools without a renderer. */
export function createToolContext(scene: Scene): ToolContext {
  return {
    scene,
    viewport: new Viewport(),
    selection: new SelectionManager(),
    history: new History(scene),
    stickyStyles: { ...DEFAULT_ELEMENT_STYLES },
    setDraft: () => {},
    setRubberBand: () => {},
    snap: () => ({ dx: 0, dy: 0, guides: [] }),
    setSnapGuides: () => {},
    commitElement: (element) => scene.add(element),
    onCommitted: () => {},
    beginTextEdit: () => {},
    isQuickShapeEnabled: () => true,
    raster: {
      store: new RasterLayerStore(() => {
        throw new Error('no canvas in headless tests');
      }),
      ensureActiveLayer: () => null,
      getSymmetry: () => 'none',
      isEraseMode: () => false,
      applySnapshot: () => {},
      notifyPainted: () => {},
    },
    requestRender: () => {},
  };
}
