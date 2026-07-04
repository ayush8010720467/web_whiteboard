import type { Editor, ToolId } from '@whiteboard/engine';
import { useEditorState } from '../editor/useEditorState';

const TOOLS: { id: ToolId; label: string; icon: string; shortcut: string }[] = [
  { id: 'pan', label: 'Hand (pan)', icon: '✋', shortcut: 'H' },
  { id: 'rectangle', label: 'Rectangle', icon: '▭', shortcut: 'R' },
];

export function Toolbar({ editor }: { editor: Editor | null }) {
  const state = useEditorState(editor);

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
    </div>
  );
}
