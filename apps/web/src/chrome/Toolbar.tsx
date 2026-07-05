import type { Editor, ToolId } from '@whiteboard/engine';
import { useRef } from 'react';
import { useEditorState } from '../editor/useEditorState';

const TOOLS: { id: ToolId; label: string; icon: string; shortcut: string }[] = [
  { id: 'select', label: 'Select', icon: '⌖', shortcut: 'V' },
  { id: 'pan', label: 'Hand (pan)', icon: '✋', shortcut: 'H' },
  { id: 'rectangle', label: 'Rectangle', icon: '▭', shortcut: 'R' },
  { id: 'ellipse', label: 'Ellipse', icon: '◯', shortcut: 'O' },
  { id: 'diamond', label: 'Diamond', icon: '◇', shortcut: 'D' },
  { id: 'arrow', label: 'Arrow', icon: '→', shortcut: 'A' },
  { id: 'line', label: 'Line', icon: '╱', shortcut: 'L' },
  { id: 'freedraw', label: 'Draw', icon: '✏️', shortcut: 'P' },
  { id: 'paint', label: 'Paint', icon: '🖌', shortcut: 'B' },
  { id: 'text', label: 'Text', icon: 'T', shortcut: 'T' },
  { id: 'frame', label: 'Frame', icon: '⬚', shortcut: 'F' },
  { id: 'eraser', label: 'Eraser', icon: '◱', shortcut: 'E' },
];

export function Toolbar({ editor }: { editor: Editor | null }) {
  const state = useEditorState(editor);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function onImagePicked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editor) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') editor.insertImage(reader.result, file.type);
    };
    reader.readAsDataURL(file);
  }

  return (
    <div className="toolbar" role="toolbar" aria-label="Drawing tools">
      {TOOLS.map((tool) => (
        <button
          key={tool.id}
          type="button"
          className={`toolbar-button${state.activeTool === tool.id ? ' is-active' : ''}`}
          aria-label={tool.label}
          aria-pressed={state.activeTool === tool.id}
          title={`${tool.label} — ${tool.shortcut}`}
          onClick={() => editor?.setTool(tool.id)}
        >
          <span aria-hidden>{tool.icon}</span>
        </button>
      ))}
      <button
        type="button"
        className="toolbar-button"
        aria-label="Insert image"
        title="Insert image"
        onClick={() => fileInputRef.current?.click()}
      >
        <span aria-hidden>🖼</span>
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={onImagePicked}
      />
      <span className="toolbar-divider" />
      <button
        type="button"
        className="toolbar-button"
        aria-label="Undo"
        title="Undo — Ctrl+Z"
        disabled={!state.canUndo}
        onClick={() => editor?.undo()}
      >
        <span aria-hidden>↺</span>
      </button>
      <button
        type="button"
        className="toolbar-button"
        aria-label="Redo"
        title="Redo — Ctrl+Shift+Z"
        disabled={!state.canRedo}
        onClick={() => editor?.redo()}
      >
        <span aria-hidden>↻</span>
      </button>
    </div>
  );
}
