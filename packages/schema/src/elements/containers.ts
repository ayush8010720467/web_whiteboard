import { z } from 'zod';
import { ElementBaseSchema } from '../base';

export const FrameElementSchema = ElementBaseSchema.extend({
  type: z.literal('frame'),
  name: z.string(),
});

export const ImageElementSchema = ElementBaseSchema.extend({
  type: z.literal('image'),
  /** Key into the document-level `files` map — binary stays out of elements. */
  fileId: z.string(),
  status: z.enum(['pending', 'saved', 'error']),
});

/** Document-level binary payload (images now, raster tiles in Phase 8). */
export const BinaryFileDataSchema = z.object({
  mimeType: z.string(),
  dataURL: z.string(),
  created: z.number(),
});

export type FrameElement = z.infer<typeof FrameElementSchema>;
export type ImageElement = z.infer<typeof ImageElementSchema>;
export type BinaryFileData = z.infer<typeof BinaryFileDataSchema>;
