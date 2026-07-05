import { z } from 'zod';
import { FrameElementSchema, ImageElementSchema } from './elements/containers';
import { FreedrawElementSchema } from './elements/freedraw';
import { LinearElementSchema } from './elements/linear';
import { PaintLayerElementSchema } from './elements/paintlayer';
import {
  DiamondElementSchema,
  EllipseElementSchema,
  RectangleElementSchema,
} from './elements/shape';
import { TextElementSchema } from './elements/text';

/**
 * The discriminated union of every element type. New element types register
 * here (and only here) — renderer, tools and MCP schemas all derive from it.
 */
export const ElementSchema = z.discriminatedUnion('type', [
  RectangleElementSchema,
  EllipseElementSchema,
  DiamondElementSchema,
  LinearElementSchema,
  TextElementSchema,
  FreedrawElementSchema,
  FrameElementSchema,
  ImageElementSchema,
  PaintLayerElementSchema,
]);

export type Element = z.infer<typeof ElementSchema>;
export type ShapeLikeElement = Exclude<Element, { type: 'line' | 'arrow' }>;
