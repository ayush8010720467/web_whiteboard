import { mountEngine, Scene } from '@whiteboard/engine';
import { createRectangle } from '@whiteboard/schema';
import { useEffect, useRef } from 'react';

function createDemoScene(): Scene {
  const scene = new Scene();
  const rect = createRectangle({
    x: 120,
    y: 100,
    width: 240,
    height: 140,
    styles: { strokeColor: '#1971c2', backgroundColor: '#a5d8ff' },
  });
  // Fixed seed keeps the rough.js wobble identical across loads — the e2e
  // visual snapshot depends on it.
  scene.add({ ...rect, seed: 20260704 });
  return scene;
}

/**
 * The React ⇄ engine boundary: React renders the host div once; the engine
 * owns everything inside it. React never draws.
 */
export function EditorCanvas() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const mount = mountEngine(host, createDemoScene());
    return () => mount.destroy();
  }, []);

  return <div ref={hostRef} className="engine-host" data-testid="engine-host" />;
}
