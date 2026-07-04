import { z } from 'zod';
import {
  DiamondElementSchema,
  EllipseElementSchema,
  RectangleElementSchema,
} from './elements/shape';

export * from './base';
export * from './defaults';
export * from './elements/shape';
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
]);

export type Element = z.infer<typeof ElementSchema>;
