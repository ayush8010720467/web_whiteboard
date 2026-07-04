import { z } from 'zod';

export const FillStyleSchema = z.enum([
  'none',
  'solid',
  'hachure',
  'cross-hatch',
  'zigzag',
  'dots',
]);
export const StrokeStyleSchema = z.enum(['solid', 'dashed', 'dotted']);
export const SloppinessSchema = z.enum(['architect', 'artist', 'cartoonist', 'precise']);
export const EdgesSchema = z.enum(['sharp', 'round']);

export const BoundElementSchema = z.object({
  id: z.string(),
  type: z.enum(['arrow', 'text']),
});

/**
 * Props shared by every element. Concrete element schemas extend this.
 *
 * CRDT-readiness invariants: `version`/`versionNonce`/`updated` support
 * last-writer-wins reconciliation, `isDeleted` is a tombstone (never hard-delete),
 * and `index` is a fractional z-index so concurrent reorders merge without
 * transformation.
 */
export const ElementBaseSchema = z.object({
  id: z.string().min(1),
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
  /** Rotation in radians about the bbox center. */
  angle: z.number(),
  strokeColor: z.string(),
  backgroundColor: z.string(),
  fillStyle: FillStyleSchema,
  strokeWidth: z.number().positive(),
  strokeStyle: StrokeStyleSchema,
  sloppiness: SloppinessSchema,
  edges: EdgesSchema,
  opacity: z.number().min(0).max(100),
  /** rough.js seed — keeps the sketchy wobble stable across redraws. */
  seed: z.number().int(),
  version: z.number().int().positive(),
  versionNonce: z.number().int(),
  /** Epoch ms of last mutation. */
  updated: z.number(),
  isDeleted: z.boolean(),
  /** Innermost-first group nesting. */
  groupIds: z.array(z.string()),
  frameId: z.string().nullable(),
  locked: z.boolean(),
  link: z.string().nullable(),
  /** Reverse index of arrows/text bound to this element. */
  boundElements: z.array(BoundElementSchema).nullable(),
  /** Fractional z-index; sort ascending for paint order. */
  index: z.string().min(1),
});

export type FillStyle = z.infer<typeof FillStyleSchema>;
export type StrokeStyle = z.infer<typeof StrokeStyleSchema>;
export type Sloppiness = z.infer<typeof SloppinessSchema>;
export type Edges = z.infer<typeof EdgesSchema>;
export type BoundElement = z.infer<typeof BoundElementSchema>;
export type ElementBase = z.infer<typeof ElementBaseSchema>;
