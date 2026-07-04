import { DEFAULT_ELEMENT_STYLES } from './defaults';
import type { RectangleElement } from './elements/shape';
import { newElementId, newNonce, newSeed } from './ids';
import { firstIndex } from './zindex';

export interface CreateElementOptions {
  x: number;
  y: number;
  width: number;
  height: number;
  index?: string;
  styles?: Partial<typeof DEFAULT_ELEMENT_STYLES>;
}

export function createRectangle(opts: CreateElementOptions): RectangleElement {
  return {
    type: 'rectangle',
    roundness: { type: 'adaptive' },
    id: newElementId(),
    x: opts.x,
    y: opts.y,
    width: opts.width,
    height: opts.height,
    angle: 0,
    ...DEFAULT_ELEMENT_STYLES,
    ...opts.styles,
    seed: newSeed(),
    version: 1,
    versionNonce: newNonce(),
    updated: Date.now(),
    isDeleted: false,
    groupIds: [],
    frameId: null,
    locked: false,
    link: null,
    boundElements: null,
    index: opts.index ?? firstIndex(),
  };
}
