import { applyTheme, getThemePreference, resolveTheme } from '@whiteboard/tokens';
import { useState } from 'react';
import { EditorCanvas } from './editor/EditorCanvas';

export function App() {
  const [theme, setTheme] = useState(() => resolveTheme(getThemePreference()));

  function toggleTheme() {
    setTheme(applyTheme(theme === 'dark' ? 'light' : 'dark'));
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1 className="app-title">Whiteboard</h1>
        <button type="button" className="theme-toggle" onClick={toggleTheme}>
          {theme === 'dark' ? '☀️ Light' : '🌙 Dark'}
        </button>
      </header>
      <EditorCanvas />
    </div>
  );
}
