import { z } from 'zod';
import { ElementBaseSchema } from '../base';

const PointSchema = z.tuple([z.number(), z.number()]);

/**
 * Painting brushes:
 *   ink      pressure-tapered pen (perfect-freehand)
 *   marker   constant-width round stroke — solid painting
 *   airbrush soft stamped gradient — skies, glows, shading
 *   chalk    scattered dabs — foliage, blossoms, texture
 */
export const BrushSchema = z.enum(['ink', 'marker', 'airbrush', 'chalk']);

export const FreedrawElementSchema = ElementBaseSchema.extend({
  type: z.literal('freedraw'),
  /** Points relative to (x, y); invariant: points[0] === [0,0]. */
  points: z.array(PointSchema).min(1),
  /** Parallel to points; empty when pressure is simulated. */
  pressures: z.array(z.number()),
  /** True for mouse/touch — perfect-freehand simulates pressure from velocity. */
  simulatePressure: z.boolean(),
  /** Stabilizer strength 0..1. */
  streamline: z.number().min(0).max(1),
  /** Default keeps pre-brush documents loading. */
  brush: BrushSchema.default('ink'),
});

export type Brush = z.infer<typeof BrushSchema>;

export type FreedrawElement = z.infer<typeof FreedrawElementSchema>;

export const DEFAULT_STREAMLINE = 0.5;
