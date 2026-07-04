import { z } from 'zod';
import { ElementBaseSchema } from '../base';

const PointSchema = z.tuple([z.number(), z.number()]);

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
});

export type FreedrawElement = z.infer<typeof FreedrawElementSchema>;

export const DEFAULT_STREAMLINE = 0.5;
