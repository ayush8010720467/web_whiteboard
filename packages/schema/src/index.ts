import { z } from 'zod';
import { FrameElementSchema, ImageElementSchema } from './elements/containers';
import { FreedrawElementSchema } from './elements/freedraw';
import { LinearElementSchema } from './elements/linear';
import {
  DiamondElementSchema,
  EllipseElementSchema,
  RectangleElementSchema,
} from './elements/shape';
import { TextElementSchema } from './elements/text';

export * from './base';
export * from './defaults';
export * from './elements/containers';
export * from './elements/freedraw';
export * from './elements/linear';
export * from './elements/shape';
export * from './elements/text';
export * from './factories';
export * from './ids';
export * from './zindex';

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
]);

export type Element = z.infer<typeof ElementSchema>;
export type ShapeLikeElement = Exclude<Element, { type: 'line' | 'arrow' }>;
