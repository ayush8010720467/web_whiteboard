import type { Editor } from '@whiteboard/engine';
import { useRef, useState } from 'react';

function download(filename: string, href: string) {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  a.click();
}

export function MainMenu({ editor }: { editor: Editor | null }) {
  const [open, setOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function saveWhiteboard() {
    if (!editor) return;
    const json = JSON.stringify(editor.toDocument(), null, 2);
    download('board.whiteboard', `data:application/json;charset=utf-8,${encodeURIComponent(json)}`);
    setOpen(false);
  }

  function openWhiteboard(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editor) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        try {
          editor.loadDocumentJSON(reader.result);
        } catch {
          window.alert('Could not open this file — it is not a valid .whiteboard document.');
        }
      }
    };
    reader.readAsText(file);
    setOpen(false);
  }

  async function exportPng() {
    const dataURL = await editor?.exportPNG(2);
    if (dataURL) download('board.png', dataURL);
    setOpen(false);
  }

  function exportSvg() {
    const svg = editor?.exportSVG();
    if (svg) {
      download('board.svg', `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
    }
    setOpen(false);
  }

  return (
    <div className="main-menu">
      <button
        type="button"
        className="toolbar-button"
        aria-label="Menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        ☰
      </button>
      {open && (
        <div className="main-menu-dropdown" data-testid="main-menu">
          <button type="button" onClick={saveWhiteboard}>
            Save to file…
          </button>
          <button type="button" onClick={() => fileInputRef.current?.click()}>
            Open file…
          </button>
          <button type="button" onClick={exportPng}>
            Export PNG
          </button>
          <button type="button" onClick={exportSvg}>
            Export SVG
          </button>
          <button type="button" onClick={() => editor?.zoomToFit()}>
            Zoom to fit
          </button>
        </div>
      )}
      <input
        ref={fileInputRef}
        type="file"
        accept=".whiteboard,application/json"
        style={{ display: 'none' }}
        onChange={openWhiteboard}
      />
    </div>
  );
}
