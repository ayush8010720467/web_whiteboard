import type { Element } from '@whiteboard/schema';
import { getElementBounds } from './bounds';

export type Alignment = 'left' | 'centerX' | 'right' | 'top' | 'middle' | 'bottom';

export interface ElementPatch {
  id: string;
  patch: { x?: number; y?: number };
}

/** Align elements within their combined bounds. <2 elements = no-op. */
export function alignElements(elements: readonly Element[], alignment: Alignment): ElementPatch[] {
  if (elements.length < 2) return [];
  const boundsList = elements.map(getElementBounds);
  const minX = Math.min(...boundsList.map((b) => b.minX));
  const maxX = Math.max(...boundsList.map((b) => b.maxX));
  const minY = Math.min(...boundsList.map((b) => b.minY));
  const maxY = Math.max(...boundsList.map((b) => b.maxY));

  return elements.map((el, i) => {
    const bounds = boundsList[i];
    if (!bounds) return { id: el.id, patch: {} };
    const width = bounds.maxX - bounds.minX;
    const height = bounds.maxY - bounds.minY;
    // Offset between the element's stored x/y and its (possibly rotated) bounds.
    const offsetX = el.x - bounds.minX;
    const offsetY = el.y - bounds.minY;
    switch (alignment) {
      case 'left':
        return { id: el.id, patch: { x: minX + offsetX } };
      case 'right':
        return { id: el.id, patch: { x: maxX - width + offsetX } };
      case 'centerX':
        return { id: el.id, patch: { x: (minX + maxX) / 2 - width / 2 + offsetX } };
      case 'top':
        return { id: el.id, patch: { y: minY + offsetY } };
      case 'bottom':
        return { id: el.id, patch: { y: maxY - height + offsetY } };
      default:
        return { id: el.id, patch: { y: (minY + maxY) / 2 - height / 2 + offsetY } };
    }
  });
}

/** Even gaps between elements; endpoints stay put. <3 elements = no-op. */
export function distributeElements(elements: readonly Element[], axis: 'x' | 'y'): ElementPatch[] {
  if (elements.length < 3) return [];
  const items = elements
    .map((el) => ({ el, bounds: getElementBounds(el) }))
    .sort((a, b) => (axis === 'x' ? a.bounds.minX - b.bounds.minX : a.bounds.minY - b.bounds.minY));

  const first = items[0];
  const last = items[items.length - 1];
  if (!first || !last) return [];

  const span =
    axis === 'x' ? last.bounds.maxX - first.bounds.minX : last.bounds.maxY - first.bounds.minY;
  const occupied = items.reduce(
    (sum, item) =>
      sum +
      (axis === 'x' ? item.bounds.maxX - item.bounds.minX : item.bounds.maxY - item.bounds.minY),
    0,
  );
  const gap = (span - occupied) / (items.length - 1);

  const patches: ElementPatch[] = [];
  let cursor = axis === 'x' ? first.bounds.maxX + gap : first.bounds.maxY + gap;
  for (let i = 1; i < items.length - 1; i++) {
    const item = items[i];
    if (!item) continue;
    const size =
      axis === 'x' ? item.bounds.maxX - item.bounds.minX : item.bounds.maxY - item.bounds.minY;
    const offset = axis === 'x' ? item.el.x - item.bounds.minX : item.el.y - item.bounds.minY;
    patches.push({
      id: item.el.id,
      patch: axis === 'x' ? { x: cursor + offset } : { y: cursor + offset },
    });
    cursor += size + gap;
  }
  return patches;
}
