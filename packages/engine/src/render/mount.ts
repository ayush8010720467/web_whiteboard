import type { Element } from '@whiteboard/schema';
import rough from 'roughjs';
import type { Scene } from '../scene/Scene';

export interface EngineMount {
  canvas: HTMLCanvasElement;
  redraw(): void;
  destroy(): void;
}

const SLOPPINESS_TO_ROUGHNESS = {
  architect: 0.5,
  artist: 1,
  cartoonist: 2.5,
  precise: 0,
} as const;

/**
 * Skeleton renderer: one canvas, full redraw on scene change.
 * Replaced by the layered dirty-flag Renderer in milestone M1.
 */
export function mountEngine(host: HTMLElement, scene: Scene): EngineMount {
  const canvas = document.createElement('canvas');
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  host.appendChild(canvas);

  const rc = rough.canvas(canvas);

  function resize(): void {
    const dpr = window.devicePixelRatio || 1;
    const { clientWidth, clientHeight } = host;
    canvas.width = clientWidth * dpr;
    canvas.height = clientHeight * dpr;
    canvas.getContext('2d')?.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawElement(element: Element): void {
    if (element.type !== 'rectangle') return;
    rc.rectangle(element.x, element.y, element.width, element.height, {
      seed: element.seed,
      roughness: SLOPPINESS_TO_ROUGHNESS[element.sloppiness],
      stroke: element.strokeColor,
      strokeWidth: element.strokeWidth,
      fill: element.backgroundColor === 'transparent' ? undefined : element.backgroundColor,
      fillStyle: element.fillStyle === 'none' ? undefined : element.fillStyle,
    });
  }

  function redraw(): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, host.clientWidth, host.clientHeight);
    for (const element of scene.getVisibleElements()) {
      drawElement(element);
    }
  }

  const unsubscribe = scene.onChange(redraw);
  const observer = new ResizeObserver(() => {
    resize();
    redraw();
  });
  observer.observe(host);
  resize();
  redraw();

  return {
    canvas,
    redraw,
    destroy() {
      unsubscribe();
      observer.disconnect();
      canvas.remove();
    },
  };
}
