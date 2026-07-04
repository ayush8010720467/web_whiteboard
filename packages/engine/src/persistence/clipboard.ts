import {
  type BinaryFileData,
  type Element,
  ElementSchema,
  newElementId,
  newNonce,
} from '@whiteboard/schema';
import { z } from 'zod';

export const PASTE_OFFSET = 16;

const ClipboardPayloadSchema = z.object({
  type: z.literal('whiteboard/clipboard'),
  elements: z.array(ElementSchema),
  files: z.record(z.string(), z.unknown()),
});

/** Serialize a selection for copy — includes files referenced by copied images. */
export function encodeClipboard(
  elements: readonly Element[],
  files: ReadonlyMap<string, BinaryFileData>,
): string {
  const referenced: Record<string, BinaryFileData> = {};
  for (const el of elements) {
    if (el.type === 'image') {
      const file = files.get(el.fileId);
      if (file) referenced[el.fileId] = file;
    }
  }
  return JSON.stringify({ type: 'whiteboard/clipboard', elements, files: referenced });
}

export interface DecodedClipboard {
  elements: Element[];
  files: Record<string, BinaryFileData>;
}

/**
 * Deserialize a paste: fresh ids, remapped group ids, dropped bindings to
 * elements outside the copied set, and a visible paste offset.
 */
export function decodeClipboard(raw: string): DecodedClipboard | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  const result = ClipboardPayloadSchema.safeParse(parsed);
  if (!result.success) return null;

  const source = result.data.elements;
  const idMap = new Map<string, string>();
  for (const el of source) {
    idMap.set(el.id, newElementId());
  }
  const groupMap = new Map<string, string>();

  const elements = source.map((el) => {
    const clone: Element = {
      ...el,
      id: idMap.get(el.id) ?? newElementId(),
      x: el.x + PASTE_OFFSET,
      y: el.y + PASTE_OFFSET,
      versionNonce: newNonce(),
      groupIds: el.groupIds.map((g) => {
        let mapped = groupMap.get(g);
        if (!mapped) {
          mapped = newElementId();
          groupMap.set(g, mapped);
        }
        return mapped;
      }),
      frameId: el.frameId && idMap.has(el.frameId) ? (idMap.get(el.frameId) ?? null) : null,
      boundElements:
        el.boundElements
          ?.filter((b) => idMap.has(b.id))
          .map((b) => ({ ...b, id: idMap.get(b.id) ?? b.id })) ?? null,
    };
    if (clone.type === 'arrow' || clone.type === 'line') {
      clone.startBinding =
        clone.startBinding && idMap.has(clone.startBinding.elementId)
          ? { ...clone.startBinding, elementId: idMap.get(clone.startBinding.elementId) ?? '' }
          : null;
      clone.endBinding =
        clone.endBinding && idMap.has(clone.endBinding.elementId)
          ? { ...clone.endBinding, elementId: idMap.get(clone.endBinding.elementId) ?? '' }
          : null;
    }
    return clone;
  });

  return { elements, files: result.data.files as Record<string, BinaryFileData> };
}
