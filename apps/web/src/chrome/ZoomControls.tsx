import type { Editor } from '@whiteboard/engine';
import { useEditorState } from '../editor/useEditorState';

export function ZoomControls({ editor }: { editor: Editor | null }) {
  const state = useEditorState(editor);

  return (
    <div className="zoom-controls">
      <button
        type="button"
        className="zoom-button"
        aria-label="Zoom out"
        onClick={() => editor?.zoomBy(1 / 1.2)}
      >
        −
      </button>
      <button
        type="button"
        className="zoom-value"
        aria-label="Reset zoom"
        data-testid="zoom-value"
        title="Reset to 100%"
        onClick={() => editor?.resetZoom()}
      >
        {Math.round(state.zoom * 100)}%
      </button>
      <button
        type="button"
        className="zoom-button"
        aria-label="Zoom in"
        onClick={() => editor?.zoomBy(1.2)}
      >
        +
      </button>
    </div>
  );
}
