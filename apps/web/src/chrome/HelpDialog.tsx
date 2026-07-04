import { useEffect, useState } from 'react';

const SHORTCUTS: [string, string][] = [
  ['V / 1', 'Select'],
  ['H', 'Hand (pan)'],
  ['R / 2', 'Rectangle'],
  ['D / 3', 'Diamond'],
  ['O / 4', 'Ellipse'],
  ['A / 5', 'Arrow'],
  ['L / 6', 'Line'],
  ['P / 7', 'Draw'],
  ['T / 8', 'Text'],
  ['F / 9', 'Frame'],
  ['E / 0', 'Eraser'],
  ['Ctrl+Z / Ctrl+Shift+Z', 'Undo / Redo'],
  ['Ctrl+C / X / V', 'Copy / Cut / Paste'],
  ['Ctrl+G / Ctrl+Shift+G', 'Group / Ungroup'],
  ['Ctrl+] / Ctrl+[', 'Raise / Lower'],
  ['Shift+1', 'Zoom to fit'],
  ['Ctrl+Wheel', 'Zoom'],
  ['Space+Drag', 'Pan'],
  ['Delete', 'Delete selection'],
  ['Escape', 'Cancel / deselect'],
  ['?', 'This dialog'],
];

export function HelpDialog() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target && /^(input|textarea|select)$/i.test(target.tagName)) return;
      if (e.key === '?') setOpen((v) => !v);
      if (e.key === 'Escape') setOpen(false);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!open) return null;
  return (
    <div className="help-backdrop" onClick={() => setOpen(false)} aria-hidden>
      <div
        className="help-dialog"
        role="dialog"
        aria-label="Keyboard shortcuts"
        data-testid="help-dialog"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <h2>Keyboard shortcuts</h2>
        <div className="help-grid">
          {SHORTCUTS.map(([keys, action]) => (
            <div key={keys} className="help-row">
              <kbd>{keys}</kbd>
              <span>{action}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
