import type { ElementBase } from './base';

/** Style props a new element inherits when the user hasn't customized anything. */
export const DEFAULT_ELEMENT_STYLES = {
  strokeColor: '#1e1e1e',
  backgroundColor: 'transparent',
  fillStyle: 'hachure',
  strokeWidth: 2,
  strokeStyle: 'solid',
  sloppiness: 'artist',
  edges: 'round',
  opacity: 100,
} satisfies Partial<ElementBase>;
