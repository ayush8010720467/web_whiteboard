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

export type RectangleElement = z.infer<typeof RectangleElementSchema>;
