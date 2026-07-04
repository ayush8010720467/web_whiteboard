import { z } from 'zod';
import { ElementBaseSchema } from '../base';

export const ArrowheadSchema = z.enum(['arrow', 'triangle', 'dot', 'bar']).nullable();

export const PointBindingSchema = z
  .object({
    elementId: z.string(),
    /** -1..1 — how far off-center the arrow aims through the shape. */
    focus: z.number(),
    /** Preserved standoff distance between endpoint and shape outline. */
    gap: z.number(),
  })
  .nullable();

const PointSchema = z.tuple([z.number(), z.number()]);

export const LinearElementSchema = ElementBaseSchema.extend({
  type: z.enum(['line', 'arrow']),
  /** Points relative to (x, y); invariant: points[0] === [0,0]. */
  points: z.array(PointSchema).min(2),
  startArrowhead: ArrowheadSchema,
  endArrowhead: ArrowheadSchema,
  startBinding: PointBindingSchema,
  endBinding: PointBindingSchema,
});

export type Arrowhead = z.infer<typeof ArrowheadSchema>;
export type PointBinding = NonNullable<z.infer<typeof PointBindingSchema>>;
export type LinearElement = z.infer<typeof LinearElementSchema>;

/**
 * Re-anchor so points[0] is [0,0]; x/y absorb the offset. Run after any
 * point edit — downstream code relies on the invariant.
 */
export function normalizePoints(
  x: number,
  y: number,
  points: readonly [number, number][],
): { x: number; y: number; points: [number, number][] } {
  const first = points[0] ?? [0, 0];
  const [dx, dy] = first;
  return {
    x: x + dx,
    y: y + dy,
    points: points.map(([px, py]) => [px - dx, py - dy] as [number, number]),
  };
}

/** Bounding extents of a point list (relative coords). */
export function pointsExtent(points: readonly [number, number][]): {
  width: number;
  height: number;
} {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  return {
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
  };
}
