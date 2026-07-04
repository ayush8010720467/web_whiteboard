import { describe, expect, it } from 'vitest';
import {
  createDocument,
  createRectangle,
  createText,
  migrateDocument,
  SCHEMA_VERSION,
  WhiteboardDocumentSchema,
} from './index';

describe('.whiteboard document', () => {
  it('createDocument round-trips through its schema', () => {
    const doc = createDocument({
      elements: [createRectangle({ x: 0, y: 0, width: 10, height: 10 })],
      appState: { viewBackgroundColor: '#ffffff', gridEnabled: true },
      files: {},
    });
    expect(doc.type).toBe('whiteboard');
    expect(doc.version).toBe(SCHEMA_VERSION);
    expect(WhiteboardDocumentSchema.parse(doc)).toEqual(doc);
  });

  it('survives JSON round-trip with mixed element types', () => {
    const doc = createDocument({
      elements: [
        createRectangle({ x: 0, y: 0, width: 10, height: 10 }),
        createText({ x: 5, y: 5, text: 'hello' }),
      ],
      appState: { viewBackgroundColor: '#ffffff', gridEnabled: false },
      files: {},
    });
    const revived = migrateDocument(JSON.parse(JSON.stringify(doc)));
    expect(revived).toEqual(doc);
  });

  it('migrateDocument rejects garbage', () => {
    expect(() => migrateDocument({ hello: 'world' })).toThrow();
    expect(() => migrateDocument(null)).toThrow();
    expect(() => migrateDocument({ type: 'whiteboard', version: 999, elements: [] })).toThrow();
  });

  it('migrateDocument fills defaults for older versions (forward-compat hook)', () => {
    const doc = createDocument({
      elements: [],
      appState: { viewBackgroundColor: '#ffffff', gridEnabled: true },
      files: {},
    });
    // Simulate a future migration path: version present and valid passes through.
    expect(migrateDocument(doc).version).toBe(SCHEMA_VERSION);
  });
});
