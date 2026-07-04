import type { Editor } from '@whiteboard/engine';
import { FONT_FAMILIES } from '@whiteboard/tokens';
import { useEffect, useRef, useState } from 'react';
import { useEditorState } from './useEditorState';

/**
 * The ONE sanctioned DOM-in-canvas exception: a textarea positioned by
 * engine-computed coordinates, pixel-matched to the canvas text rendering.
 * The engine skips drawing the element while this is open.
 */
export function TextEditorOverlay({ editor }: { editor: Editor | null }) {
  const state = useEditorState(editor);
  const id = state.editingTextId;
  const element = id && editor ? editor.scene.get(id) : undefined;

  if (!editor || !element || element.type !== 'text') return null;
  return <TextEditor key={element.id} editor={editor} elementId={element.id} />;
}

function TextEditor({ editor, elementId }: { editor: Editor; elementId: string }) {
  useEditorState(editor); // re-render on scene/viewport changes
  const ref = useRef<HTMLTextAreaElement>(null);
  const element = editor.scene.get(elementId);
  const [value, setValue] = useState(() =>
    element && element.type === 'text' ? element.originalText : '',
  );

  useEffect(() => {
    // Focus after the triggering pointer event fully settles.
    const raf = requestAnimationFrame(() => {
      ref.current?.focus();
      ref.current?.select();
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  if (!element || element.type !== 'text') return null;

  const zoom = editor.viewport.zoom;
  const [left, top] = editor.viewport.sceneToScreen([element.x, element.y]);
  const width = Math.max(element.width * zoom, 30);
  const height = Math.max(element.height * zoom, element.fontSize * element.lineHeight * zoom);

  return (
    <textarea
      ref={ref}
      data-testid="text-editor"
      className="text-editor"
      value={value}
      onChange={(e) => {
        setValue(e.target.value);
        editor.updateEditingText(e.target.value);
      }}
      onBlur={() => editor.commitTextEdit()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape' || (e.key === 'Enter' && (e.metaKey || e.ctrlKey))) {
          e.preventDefault();
          editor.commitTextEdit();
        }
      }}
      style={{
        position: 'absolute',
        left,
        top,
        width,
        height,
        fontSize: element.fontSize * zoom,
        lineHeight: String(element.lineHeight),
        fontFamily: FONT_FAMILIES[element.fontFamily],
        color: element.strokeColor,
        textAlign: element.textAlign,
      }}
    />
  );
}
