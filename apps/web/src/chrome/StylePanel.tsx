import type { Editor, StyleProps } from '@whiteboard/engine';
import { BACKGROUND_COLORS, STROKE_COLORS } from '@whiteboard/tokens';
import { useEditorState } from '../editor/useEditorState';

const FILL_STYLES = ['hachure', 'cross-hatch', 'solid'] as const;
const STROKE_WIDTHS = [
  { value: 1, label: 'Thin' },
  { value: 2, label: 'Bold' },
  { value: 4, label: 'Extra bold' },
] as const;
const STROKE_STYLES = ['solid', 'dashed', 'dotted'] as const;
const SLOPPINESS = ['architect', 'artist', 'cartoonist'] as const;

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="style-row">
      <span className="style-label">{label}</span>
      <div className="style-options">{children}</div>
    </div>
  );
}

export function StylePanel({ editor }: { editor: Editor | null }) {
  const state = useEditorState(editor);

  const drawingToolActive = [
    'rectangle',
    'ellipse',
    'diamond',
    'arrow',
    'line',
    'freedraw',
  ].includes(state.activeTool);
  if (!drawingToolActive && state.selectedCount === 0) return null;

  const styles = state.styles;
  const apply = (patch: Partial<StyleProps>) => editor?.applyStyle(patch);

  return (
    <div className="style-panel" data-testid="style-panel">
      <Row label="Stroke">
        {STROKE_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            className={`swatch${styles.strokeColor === color ? ' is-active' : ''}`}
            style={{ background: color }}
            aria-label={`Stroke color ${color}`}
            onClick={() => apply({ strokeColor: color })}
          />
        ))}
      </Row>
      <Row label="Background">
        {BACKGROUND_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            className={`swatch${color === 'transparent' ? ' swatch-transparent' : ''}${styles.backgroundColor === color ? ' is-active' : ''}`}
            style={color === 'transparent' ? undefined : { background: color }}
            aria-label={`Background color ${color}`}
            onClick={() => apply({ backgroundColor: color })}
          />
        ))}
      </Row>
      <Row label="Fill">
        {FILL_STYLES.map((fill) => (
          <button
            key={fill}
            type="button"
            className={`style-option${styles.fillStyle === fill ? ' is-active' : ''}`}
            aria-label={`Fill style ${fill}`}
            title={fill}
            onClick={() => apply({ fillStyle: fill })}
          >
            {fill === 'hachure' ? '▨' : fill === 'cross-hatch' ? '▩' : '■'}
          </button>
        ))}
      </Row>
      <Row label="Stroke width">
        {STROKE_WIDTHS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            className={`style-option${styles.strokeWidth === value ? ' is-active' : ''}`}
            aria-label={label}
            title={label}
            onClick={() => apply({ strokeWidth: value })}
          >
            <span
              style={{
                borderTop: `${value}px solid currentColor`,
                width: 16,
                display: 'inline-block',
              }}
            />
          </button>
        ))}
      </Row>
      <Row label="Stroke style">
        {STROKE_STYLES.map((strokeStyle) => (
          <button
            key={strokeStyle}
            type="button"
            className={`style-option${styles.strokeStyle === strokeStyle ? ' is-active' : ''}`}
            aria-label={`Stroke style ${strokeStyle}`}
            title={strokeStyle}
            onClick={() => apply({ strokeStyle })}
          >
            {strokeStyle === 'solid' ? '—' : strokeStyle === 'dashed' ? '╌' : '┈'}
          </button>
        ))}
      </Row>
      <Row label="Sloppiness">
        {SLOPPINESS.map((sloppiness) => (
          <button
            key={sloppiness}
            type="button"
            className={`style-option${styles.sloppiness === sloppiness ? ' is-active' : ''}`}
            aria-label={`Sloppiness ${sloppiness}`}
            title={sloppiness}
            onClick={() => apply({ sloppiness })}
          >
            {sloppiness === 'architect' ? '⌐' : sloppiness === 'artist' ? '∿' : '≈'}
          </button>
        ))}
      </Row>
      <Row label="Opacity">
        <input
          type="range"
          min={0}
          max={100}
          aria-label="Opacity"
          value={typeof styles.opacity === 'number' ? styles.opacity : 100}
          onChange={(e) => apply({ opacity: Number(e.target.value) })}
        />
      </Row>

      {state.selectedCount > 0 && (
        <>
          <Row label="Layer">
            <button
              type="button"
              className="style-option"
              aria-label="Send to back"
              title="Send to back"
              onClick={() => editor?.changeZOrder('toBack')}
            >
              ⤓
            </button>
            <button
              type="button"
              className="style-option"
              aria-label="Send backward"
              title="Send backward"
              onClick={() => editor?.changeZOrder('backward')}
            >
              ↓
            </button>
            <button
              type="button"
              className="style-option"
              aria-label="Bring forward"
              title="Bring forward"
              onClick={() => editor?.changeZOrder('forward')}
            >
              ↑
            </button>
            <button
              type="button"
              className="style-option"
              aria-label="Bring to front"
              title="Bring to front"
              onClick={() => editor?.changeZOrder('toFront')}
            >
              ⤒
            </button>
          </Row>
          {state.selectedCount >= 2 && (
            <Row label="Align">
              <button
                type="button"
                className="style-option"
                aria-label="Align left"
                onClick={() => editor?.align('left')}
              >
                ⇤
              </button>
              <button
                type="button"
                className="style-option"
                aria-label="Align center"
                onClick={() => editor?.align('centerX')}
              >
                ↔
              </button>
              <button
                type="button"
                className="style-option"
                aria-label="Align right"
                onClick={() => editor?.align('right')}
              >
                ⇥
              </button>
              <button
                type="button"
                className="style-option"
                aria-label="Align top"
                onClick={() => editor?.align('top')}
              >
                ⤒
              </button>
              <button
                type="button"
                className="style-option"
                aria-label="Align bottom"
                onClick={() => editor?.align('bottom')}
              >
                ⤓
              </button>
            </Row>
          )}
          <Row label="Actions">
            {state.canGroup && (
              <button
                type="button"
                className="style-option"
                aria-label="Group selection"
                title="Group — Ctrl+G"
                onClick={() => editor?.groupSelection()}
              >
                ⧉
              </button>
            )}
            {state.canUngroup && (
              <button
                type="button"
                className="style-option"
                aria-label="Ungroup selection"
                title="Ungroup — Ctrl+Shift+G"
                onClick={() => editor?.ungroupSelection()}
              >
                ⧉̸
              </button>
            )}
            <button
              type="button"
              className="style-option"
              aria-label="Delete selection"
              title="Delete"
              onClick={() => editor?.deleteSelection()}
            >
              🗑
            </button>
          </Row>
        </>
      )}
    </div>
  );
}
