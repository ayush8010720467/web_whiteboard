import type { Element, TextElement } from '@whiteboard/schema';
import type { TextMeasurer } from '../text/measure';
import type { Scene } from './Scene';

export const CONTAINER_TEXT_PADDING = 10;

/** The text element bound inside `container`, if any. */
export function getBoundText(scene: Scene, container: Element): TextElement | null {
  for (const bound of container.boundElements ?? []) {
    if (bound.type !== 'text') continue;
    const el = scene.get(bound.id);
    if (el?.type === 'text') return el;
  }
  return null;
}

/**
 * Re-wrap and re-position a container's bound text (call after the container
 * mutates). Grows the container when the text block exceeds its height.
 * Deleting the container tombstones the text.
 */
export function layoutContainerText(
  scene: Scene,
  containerId: string,
  measurer: TextMeasurer,
): void {
  const container = scene.get(containerId);
  if (!container) return;
  const text = getBoundText(scene, container);
  if (!text) return;

  if (container.isDeleted) {
    if (!text.isDeleted) scene.mutate(text.id, { isDeleted: true });
    return;
  }

  const maxWidth = Math.max(20, container.width - CONTAINER_TEXT_PADDING * 2);
  const metrics = measurer.measureBlock(text.originalText, {
    fontSize: text.fontSize,
    fontFamily: text.fontFamily,
    lineHeight: text.lineHeight,
    maxWidth,
  });

  // Grow the container if the text block no longer fits vertically.
  const requiredHeight = metrics.height + CONTAINER_TEXT_PADDING * 2;
  if (container.height < requiredHeight) {
    scene.mutate(containerId, { height: requiredHeight });
  }
  const height = Math.max(container.height, requiredHeight);

  const x =
    text.textAlign === 'left'
      ? container.x + CONTAINER_TEXT_PADDING
      : text.textAlign === 'right'
        ? container.x + container.width - CONTAINER_TEXT_PADDING - metrics.width
        : container.x + container.width / 2 - metrics.width / 2;
  const y =
    text.verticalAlign === 'top'
      ? container.y + CONTAINER_TEXT_PADDING
      : text.verticalAlign === 'bottom'
        ? container.y + height - CONTAINER_TEXT_PADDING - metrics.height
        : container.y + height / 2 - metrics.height / 2;

  scene.mutate(text.id, {
    text: metrics.text,
    x,
    y,
    width: metrics.width,
    height: metrics.height,
  });
}
