import { z } from 'zod';
import { ElementBaseSchema } from '../base';

export const RoundnessSchema = z
  .object({
    type: z.literal('adaptive'),
    value: z.number().optional(),
  })
  .nullable();

export const RectangleElementSchema = ElementBaseSchema.extend({
  type: z.literal('rectangle'),
  roundness: RoundnessSchema,
});

export const EllipseElementSchema = ElementBaseSchema.extend({
  type: z.literal('ellipse'),
});

export const DiamondElementSchema = ElementBaseSchema.extend({
  type: z.literal('diamond'),
});

export type RectangleElement = z.infer<typeof RectangleElementSchema>;
export type EllipseElement = z.infer<typeof EllipseElementSchema>;
export type DiamondElement = z.infer<typeof DiamondElementSchema>;
export type ShapeElement = RectangleElement | EllipseElement | DiamondElement;
