import type { Bounds } from '../geometry/bounds';
import { clamp, type Point } from '../geometry/math';

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 30;

/**
 * Pan/zoom state. Screen↔scene mapping:
 *   screen = (scene - scroll) * zoom
 * All hit-testing and tools work in scene coords; conversion happens at the
 * input boundary only.
 */
export class Viewport {
  scrollX = 0;
  scrollY = 0;
  private currentZoom = 1;
  private listeners = new Set<() => void>();

  get zoom(): number {
    return this.currentZoom;
  }

  screenToScene([sx, sy]: Point): Point {
    return [sx / this.currentZoom + this.scrollX, sy / this.currentZoom + this.scrollY];
  }

  sceneToScreen([x, y]: Point): Point {
    return [(x - this.scrollX) * this.currentZoom, (y - this.scrollY) * this.currentZoom];
  }

  /** Pan by screen-space pixels (drag content right = positive dx). */
  panBy(dx: number, dy: number): void {
    if (dx === 0 && dy === 0) return;
    this.scrollX -= dx / this.currentZoom;
    this.scrollY -= dy / this.currentZoom;
    this.notify();
  }

  /** Multiply zoom by `factor`, keeping the scene point under `anchor` fixed. */
  zoomAt(anchor: Point, factor: number): void {
    this.setZoom(this.currentZoom * factor, anchor);
  }

  /** Set absolute zoom, keeping the scene point under `anchor` fixed. */
  setZoom(zoom: number, anchor: Point): void {
    const next = clamp(zoom, MIN_ZOOM, MAX_ZOOM);
    if (next === this.currentZoom) return;
    const [ax, ay] = anchor;
    const sceneX = ax / this.currentZoom + this.scrollX;
    const sceneY = ay / this.currentZoom + this.scrollY;
    this.scrollX = sceneX - ax / next;
    this.scrollY = sceneY - ay / next;
    this.currentZoom = next;
    this.notify();
  }

  getVisibleSceneRect(screenWidth: number, screenHeight: number): Bounds {
    return {
      minX: this.scrollX,
      minY: this.scrollY,
      maxX: this.scrollX + screenWidth / this.currentZoom,
      maxY: this.scrollY + screenHeight / this.currentZoom,
    };
  }

  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    for (const listener of this.listeners) listener();
  }
}
