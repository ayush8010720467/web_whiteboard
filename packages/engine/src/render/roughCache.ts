import type { Element } from '@whiteboard/schema';
import rough from 'roughjs';
import type { Drawable } from 'roughjs/bin/core';
import { roughOptions } from './roughOptions';

interface CacheEntry {
  signature: string;
  drawables: Drawable[];
}

/**
 * Per-element cache of rough.js Drawables, generated in LOCAL coordinates
 * (origin 0,0) so move/rotate never regenerate — the renderer translates at
 * draw time. Only geometry (width/height) or style changes invalidate.
 */
export class RoughCache {
  private generator = rough.generator();
  private cache = new Map<string, CacheEntry>();

  get size(): number {
    return this.cache.size;
  }

  get(element: Element): Drawable[] {
    const signature = signatureOf(element);
    const hit = this.cache.get(element.id);
    if (hit && hit.signature === signature) return hit.drawables;
    const drawables = this.generate(element);
    this.cache.set(element.id, { signature, drawables });
    return drawables;
  }

  /** Drop cache entries for elements not in `aliveIds`. */
  retainOnly(aliveIds: ReadonlySet<string>): void {
    for (const id of this.cache.keys()) {
      if (!aliveIds.has(id)) this.cache.delete(id);
    }
  }

  private generate(element: Element): Drawable[] {
    const options = roughOptions(element);
    const { width, height } = element;
    switch (element.type) {
      case 'rectangle':
        return [this.generator.rectangle(0, 0, width, height, options)];
      case 'ellipse':
        return [this.generator.ellipse(width / 2, height / 2, width, height, options)];
      case 'diamond':
        return [
          this.generator.polygon(
            [
              [width / 2, 0],
              [width, height / 2],
              [width / 2, height],
              [0, height / 2],
            ],
            options,
          ),
        ];
      case 'line':
      case 'arrow': {
        const drawables = [this.generator.linearPath(element.points, options)];
        if (element.startArrowhead) {
          drawables.push(...this.arrowhead(element.points, 'start', options));
        }
        if (element.endArrowhead) {
          drawables.push(...this.arrowhead(element.points, 'end', options));
        }
        return drawables;
      }
      default:
        return [];
    }
  }

  private arrowhead(
    points: readonly [number, number][],
    end: 'start' | 'end',
    options: ReturnType<typeof roughOptions>,
  ): Drawable[] {
    const tip = end === 'start' ? points[0] : points[points.length - 1];
    const prev = end === 'start' ? points[1] : points[points.length - 2];
    if (!tip || !prev) return [];
    const dx = tip[0] - prev[0];
    const dy = tip[1] - prev[1];
    const length = Math.hypot(dx, dy) || 1;
    const size = Math.min(24, Math.max(12, length * 0.35));
    const angle = Math.atan2(dy, dx);
    const spread = Math.PI / 7;
    const wing = (offset: number): [number, number] => [
      tip[0] - size * Math.cos(angle + offset),
      tip[1] - size * Math.sin(angle + offset),
    ];
    return [
      this.generator.line(tip[0], tip[1], ...wing(spread), options),
      this.generator.line(tip[0], tip[1], ...wing(-spread), options),
    ];
  }
}

function signatureOf(element: Element): string {
  return JSON.stringify([
    element.type,
    element.width,
    element.height,
    element.strokeColor,
    element.backgroundColor,
    element.fillStyle,
    element.strokeWidth,
    element.strokeStyle,
    element.sloppiness,
    element.edges,
    element.seed,
    // Linear elements: geometry lives in the point list.
    'points' in element ? element.points : null,
    'startArrowhead' in element ? [element.startArrowhead, element.endArrowhead] : null,
  ]);
}
