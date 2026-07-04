import { z } from 'zod';
import { ElementBaseSchema } from '../base';

export const FontFamilySchema = z.enum(['hand', 'normal', 'code']);
export const TextAlignSchema = z.enum(['left', 'center', 'right']);
export const VerticalAlignSchema = z.enum(['top', 'middle', 'bottom']);

export const TextElementSchema = ElementBaseSchema.extend({
  type: z.literal('text'),
  /** Rendered text (post-wrap when contained). */
  text: z.string(),
  /** Pre-wrap source — re-wrapped when the container resizes. */
  originalText: z.string(),
  fontSize: z.number().positive(),
  fontFamily: FontFamilySchema,
  textAlign: TextAlignSchema,
  verticalAlign: VerticalAlignSchema,
  /** Unitless multiplier (stored so font swaps don't reflow history). */
  lineHeight: z.number().positive(),
  /** Set when the text lives inside a shape. */
  containerId: z.string().nullable(),
  /** Standalone click-created text grows with typing. */
  autoResize: z.boolean(),
});

export type FontFamily = z.infer<typeof FontFamilySchema>;
export type TextAlign = z.infer<typeof TextAlignSchema>;
export type VerticalAlign = z.infer<typeof VerticalAlignSchema>;
export type TextElement = z.infer<typeof TextElementSchema>;

export const DEFAULT_FONT_SIZE = 20;
export const DEFAULT_LINE_HEIGHT = 1.25;
