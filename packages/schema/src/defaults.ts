import type { ElementBase } from './base';

export type ElementStyleDefaults = Pick<
  ElementBase,
  | 'strokeColor'
  | 'backgroundColor'
  | 'fillStyle'
  | 'strokeWidth'
  | 'strokeStyle'
  | 'sloppiness'
  | 'edges'
  | 'opacity'
>;

/** Style props a new element inherits when the user hasn't customized anything. */
export const DEFAULT_ELEMENT_STYLES: ElementStyleDefaults = {
  strokeColor: '#1e1e1e',
  backgroundColor: 'transparent',
  fillStyle: 'hachure',
  strokeWidth: 2,
  strokeStyle: 'solid',
  sloppiness: 'artist',
  edges: 'round',
  opacity: 100,
};
