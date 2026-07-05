import { Editor } from '@whiteboard/engine';
import { createRectangle } from '@whiteboard/schema';
import { useEffect, useRef, useState } from 'react';
import { HelpDialog } from '../chrome/HelpDialog';
import { LayerPanel } from '../chrome/LayerPanel';
import { MainMenu } from '../chrome/MainMenu';
import { StylePanel } from '../chrome/StylePanel';
import { Toolbar } from '../chrome/Toolbar';
import { ZoomControls } from '../chrome/ZoomControls';
import { TextEditorOverlay } from './TextEditorOverlay';
import { roomFromHash, shareCurrentBoard, useCollab } from './useCollab';

function demoElements() {
  const rect = createRectangle({
    x: 120,
    y: 100,
    width: 240,
    height: 140,
    styles: { strokeColor: '#1971c2', backgroundColor: '#a5d8ff' },
  });
  // Fixed seed keeps the rough.js wobble identical across loads — the e2e
  // visual snapshot depends on it.
  return [{ ...rect, seed: 20260704 }];
}

/**
 * The React ⇄ engine boundary: React renders the host div once; the engine
 * owns everything inside it. React never draws.
 */
export function EditorCanvas() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const collab = useCollab(editor);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const room = roomFromHash();
    const instance = new Editor(host, {
      // Rooms persist under their own key; scratch keeps its own board.
      persistenceKey: room ? `whiteboard.room.${room}` : undefined,
      initialElements: room ? [] : demoElements(),
    });
    setEditor(instance);
    if (import.meta.env.DEV) {
      // e2e test hook — dev server only, never in production builds.
      (window as unknown as { __whiteboardEditor?: Editor }).__whiteboardEditor = instance;
    }
    return () => {
      instance.destroy();
      setEditor(null);
    };
  }, []);

  return (
    <div className="editor">
      <div ref={hostRef} className="engine-host" data-testid="engine-host" />
      <TextEditorOverlay editor={editor} />
      <MainMenu editor={editor} />
      <button
        type="button"
        className="share-button"
        data-testid="share-button"
        onClick={() => shareCurrentBoard()}
      >
        {collab.room ? `🟢 Live · ${collab.peerCount + 1} here` : 'Share'}
      </button>
      <Toolbar editor={editor} />
      <StylePanel editor={editor} />
      <LayerPanel editor={editor} />
      <ZoomControls editor={editor} />
      <HelpDialog />
    </div>
  );
}
