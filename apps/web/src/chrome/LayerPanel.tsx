import type { Editor } from '@whiteboard/engine';
import type { BlendMode } from '@whiteboard/schema';
import { useEditorState } from '../editor/useEditorState';

const BLEND_MODES: BlendMode[] = [
  'normal',
  'multiply',
  'screen',
  'overlay',
  'darken',
  'lighten',
  'color-dodge',
  'color-burn',
  'difference',
];

/** Paint layer stack — visible whenever painting is in play. */
export function LayerPanel({ editor }: { editor: Editor | null }) {
  const state = useEditorState(editor);
  if (state.activeTool !== 'paint' && state.paintLayers.length === 0) return null;

  return (
    <div className="layer-panel" data-testid="layer-panel">
      <div className="layer-panel-head">
        <span>Layers</span>
        <button
          type="button"
          className="style-option"
          aria-label="Add paint layer"
          title="Add layer"
          onClick={() => editor?.addPaintLayer()}
        >
          +
        </button>
      </div>
      {[...state.paintLayers].reverse().map((layer) => (
        <div
          key={layer.id}
          className={`layer-row${layer.id === state.activePaintLayerId ? ' is-active' : ''}`}
        >
          <button
            type="button"
            className="layer-name"
            aria-label={`Activate ${layer.name}`}
            onClick={() => editor?.setActivePaintLayer(layer.id)}
          >
            {layer.name}
          </button>
          <select
            aria-label={`Blend mode for ${layer.name}`}
            value={layer.blendMode}
            onChange={(e) => editor?.setLayerBlendMode(layer.id, e.target.value as BlendMode)}
          >
            {BLEND_MODES.map((mode) => (
              <option key={mode} value={mode}>
                {mode}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="style-option"
            aria-label={`${layer.hidden ? 'Show' : 'Hide'} ${layer.name}`}
            title={layer.hidden ? 'Show' : 'Hide'}
            onClick={() => editor?.setLayerHidden(layer.id, !layer.hidden)}
          >
            {layer.hidden ? '🚫' : '👁'}
          </button>
        </div>
      ))}
    </div>
  );
}
