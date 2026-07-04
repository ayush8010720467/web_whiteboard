import type { Editor, EditorStateSnapshot } from '@whiteboard/engine';
import { useSyncExternalStore } from 'react';

const EMPTY_STATE: EditorStateSnapshot = {
  activeTool: 'rectangle',
  zoom: 1,
  elementCount: 0,
  gridEnabled: true,
};

/** Subscribe React chrome to the engine's cached state snapshot. */
export function useEditorState(editor: Editor | null): EditorStateSnapshot {
  return useSyncExternalStore(
    (onChange) => (editor ? editor.subscribe(onChange) : () => {}),
    () => (editor ? editor.getState() : EMPTY_STATE),
  );
}
