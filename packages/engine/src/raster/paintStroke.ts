import type { Point } from '../geometry/math';
import { type Stamp, stampPositions } from '../render/brush';

export type Symmetry = 'none' | 'vertical' | 'horizontal';

export interface PaintStrokeParams {
  /** Brush diameter in layer pixels. */
  size: number;
  symmetry: Symmetry;
}

interface LayerRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Scene-space stroke points → layer-local stamps, with optional mirror
 * symmetry across the layer's center lines. Pure math — pixels happen in
 * the tool against the backing canvas.
 */
export function strokeStamps(
  scenePoints: readonly Point[],
  pressures: readonly number[],
  params: PaintStrokeParams,
  layer: LayerRegion,
): Stamp[] {
  const local = scenePoints.map((p) => [p[0] - layer.x, p[1] - layer.y] as Point);
  const spacing = Math.max(1, params.size * 0.35);
  const stamps = stampPositions(local, spacing, pressures);

  // The dab train must reach the stroke's end, not stop at the last grid step.
  const tail = local[local.length - 1];
  const lastStamp = stamps[stamps.length - 1];
  if (
    tail &&
    lastStamp &&
    Math.hypot(tail[0] - lastStamp.point[0], tail[1] - lastStamp.point[1]) > 0.5
  ) {
    stamps.push({ point: [tail[0], tail[1]], pressure: pressures[pressures.length - 1] ?? 0.5 });
  }

  if (params.symmetry === 'none') return stamps;
  const mirrored = stamps.map((stamp) => ({
    pressure: stamp.pressure,
    point:
      params.symmetry === 'vertical'
        ? ([layer.width - stamp.point[0], stamp.point[1]] as Point)
        : ([stamp.point[0], layer.height - stamp.point[1]] as Point),
  }));
  return [...stamps, ...mirrored];
}

export interface BrushPixelParams {
  color: string;
  size: number;
  /** 0 = airbrush-soft edge, 1 = hard round. */
  hardness: number;
  /** Per-stamp alpha (flow). */
  flow: number;
  erase: boolean;
}

/** Stamp a dab onto a layer context (browser-only). */
export function stampDab(
  ctx: CanvasRenderingContext2D,
  stamp: Stamp,
  params: BrushPixelParams,
): void {
  const radius = Math.max(0.5, (params.size / 2) * (0.5 + stamp.pressure));
  ctx.save();
  ctx.globalCompositeOperation = params.erase ? 'destination-out' : 'source-over';
  ctx.globalAlpha = params.flow;
  if (params.hardness >= 0.99) {
    ctx.fillStyle = params.color;
    ctx.beginPath();
    ctx.arc(stamp.point[0], stamp.point[1], radius, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const gradient = ctx.createRadialGradient(
      stamp.point[0],
      stamp.point[1],
      radius * params.hardness,
      stamp.point[0],
      stamp.point[1],
      radius,
    );
    gradient.addColorStop(0, params.color);
    gradient.addColorStop(1, `${params.color}00`);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(stamp.point[0], stamp.point[1], radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
