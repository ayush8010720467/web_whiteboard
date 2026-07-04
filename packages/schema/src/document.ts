import { z } from 'zod';
import { ElementSchema } from './element';
import { BinaryFileDataSchema } from './elements/containers';

export const SCHEMA_VERSION = 1;

export const AppStateSchema = z.object({
  viewBackgroundColor: z.string(),
  gridEnabled: z.boolean(),
});

export const WhiteboardDocumentSchema = z.object({
  type: z.literal('whiteboard'),
  version: z.literal(SCHEMA_VERSION),
  source: z.string(),
  elements: z.array(ElementSchema),
  appState: AppStateSchema,
  files: z.record(z.string(), BinaryFileDataSchema),
});

export type AppState = z.infer<typeof AppStateSchema>;
export type WhiteboardDocument = z.infer<typeof WhiteboardDocumentSchema>;

export interface CreateDocumentOptions {
  elements: WhiteboardDocument['elements'];
  appState: AppState;
  files: WhiteboardDocument['files'];
  source?: string;
}

export function createDocument(opts: CreateDocumentOptions): WhiteboardDocument {
  return {
    type: 'whiteboard',
    version: SCHEMA_VERSION,
    source: opts.source ?? 'whiteboard',
    elements: opts.elements,
    appState: opts.appState,
    files: opts.files,
  };
}

/**
 * Parse + migrate a raw document (file open, localStorage restore). Each
 * future schema version adds a vN→vN+1 step BEFORE the final parse — the
 * chain exists from day one so old autosaves always load.
 */
export function migrateDocument(raw: unknown): WhiteboardDocument {
  if (raw === null || typeof raw !== 'object') {
    throw new Error('not a whiteboard document');
  }
  const candidate = raw as Record<string, unknown>;
  // v1 is current — future: if (candidate.version === 1) candidate = migrateV1toV2(candidate)
  return WhiteboardDocumentSchema.parse(candidate);
}
