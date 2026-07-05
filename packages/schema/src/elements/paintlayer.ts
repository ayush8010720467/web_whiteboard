import { z } from 'zod';
import { ElementBaseSchema } from '../base';

/** Native canvas composite operations — GPU-cheap and export-safe. */
export const BlendModeSchema = z.enum([
  'normal',
  'multiply',
  'screen',
  'overlay',
  'darken',
  'lighten',
  'color-dodge',
  'color-burn',
  'difference',
]);

/**
 * A raster paint layer living in the scene graph like any other element —
 * it moves, z-orders and selects normally. Pixels live in the engine's
 * RasterLayerStore at runtime; `fileId` points at the flattened PNG snapshot
 * in the document files map for persistence.
 */
export const PaintLayerElementSchema = ElementBaseSchema.extend({
  type: z.literal('paintlayer'),
  name: z.string(),
  blendMode: BlendModeSchema,
  hidden: z.boolean(),
  fileId: z.string().nullable(),
});

export type BlendMode = z.infer<typeof BlendModeSchema>;
export type PaintLayerElement = z.infer<typeof PaintLayerElementSchema>;
