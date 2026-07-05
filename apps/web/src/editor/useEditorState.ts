import type { Editor, EditorStateSnapshot } from '@whiteboard/engine';
import { DEFAULT_ELEMENT_STYLES } from '@whiteboard/schema';
import { useSyncExternalStore } from 'react';

const EMPTY_STATE: EditorStateSnapshot = {
  activeTool: 'select',
  zoom: 1,
  elementCount: 0,
  gridEnabled: true,
  selectedCount: 0,
  canUndo: false,
  canRedo: false,
  styles: { ...DEFAULT_ELEMENT_STYLES, brush: 'ink' },
  canGroup: false,
  canUngroup: false,
  editingTextId: null,
  quickShapeEnabled: true,
  paintLayers: [],
  activePaintLayerId: null,
  paintSymmetry: 'none',
  paintEraseMode: false,
};

/** Subscribe React chrome to the engine's cached state snapshot. */
export function useEditorState(editor: Editor | null): EditorStateSnapshot {
  return useSyncExternalStore(
    (onChange) => (editor ? editor.subscribe(onChange) : () => {}),
    () => (editor ? editor.getState() : EMPTY_STATE),
  );
}
